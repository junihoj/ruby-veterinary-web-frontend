"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { AppError } from "@/shared/api/errors";

import { signHistoryUpload } from "../api/client";
import {
  MAX_HISTORY_UPLOADS,
  validateHistoryFile,
  type HistoryUploadMimeType,
  type SignUploadResult,
} from "../api/schemas";
import {
  putFileToSignedUrl,
  UploadAbortedError,
  UploadFailedError,
} from "../api/upload";

export type HistoryUploadStatus =
  | "signing"
  | "uploading"
  | "ready"
  | "failed";

export interface HistoryUploadItem {
  id: string;
  name: string;
  size: number;
  mimeType: HistoryUploadMimeType | null;
  status: HistoryUploadStatus;
  progress: number | null;
  uploadId: string | null;
  error: string | null;
}

export interface UseHistoryUploadOptions {
  /** Called before signing so a draft can survive a session-expiry redirect. */
  onBeforeSign?: () => void;
  /** Called after a sign attempt finishes; `sessionExpired` keeps the draft. */
  onAfterSignAttempt?: (sessionExpired: boolean) => void;
}

function isSessionExpired(error: unknown): boolean {
  return error instanceof AppError && error.code === "SESSION_EXPIRED";
}

function mapSignError(error: unknown): string {
  if (error instanceof AppError) {
    if (error.status === 413 || error.code === "UPLOAD_TOO_LARGE") {
      return "This file is too large - files must be 10 MB or smaller.";
    }
    if (error.code === "UNAUTHENTICATED") {
      return "Sign in to attach medical history, or continue without files.";
    }
    if (error.status === 429 || error.code === "RATE_LIMITED") {
      return "Too many upload attempts. Please wait a moment and try again.";
    }
    if (error.status >= 500) {
      return "File uploads are temporarily unavailable. Retry, continue without files, or call the clinic.";
    }
    return error.message;
  }
  return "We could not prepare this upload. Please try again or call the clinic.";
}

function mapPutError(error: unknown): string {
  if (error instanceof UploadAbortedError) {
    return "Upload cancelled. You can retry or remove this file.";
  }
  if (error instanceof UploadFailedError) {
    return error.message;
  }
  return "We could not finish uploading this file. Please try again or call the clinic.";
}

export function useHistoryUpload(options: UseHistoryUploadOptions = {}) {
  const [items, setItems] = useState<HistoryUploadItem[]>([]);
  const [queueError, setQueueError] = useState<string | null>(null);

  const itemsRef = useRef<HistoryUploadItem[]>([]);
  const filesRef = useRef(new Map<string, File>());
  const signedRef = useRef(new Map<string, SignUploadResult>());
  const abortsRef = useRef(new Map<string, () => void>());
  const removedRef = useRef(new Set<string>());
  const cancelledRef = useRef(new Set<string>());
  const nextIdRef = useRef(0);
  const { onBeforeSign, onAfterSignAttempt } = options;

  useEffect(() => {
    const aborts = abortsRef.current;
    const removed = removedRef.current;
    return () => {
      for (const [id, abort] of aborts) {
        removed.add(id);
        abort();
      }
      aborts.clear();
    };
  }, []);

  const applyItems = useCallback(
    (
      updater: (current: HistoryUploadItem[]) => HistoryUploadItem[],
    ): void => {
      const next = updater(itemsRef.current);
      itemsRef.current = next;
      setItems(next);
    },
    [],
  );

  const updateItem = useCallback(
    (id: string, patch: Partial<HistoryUploadItem>): void => {
      applyItems((current) =>
        current.map((item) => (item.id === id ? { ...item, ...patch } : item)),
      );
    },
    [applyItems],
  );

  const markCancelled = useCallback(
    (id: string): void => {
      updateItem(id, {
        status: "failed",
        progress: null,
        error: "Upload cancelled. You can retry or remove this file.",
      });
    },
    [updateItem],
  );

  const processItem = useCallback(
    async (
      itemId: string,
      file: File,
      mimeType: HistoryUploadMimeType,
      reuseSigned: boolean,
    ): Promise<void> => {
      if (removedRef.current.has(itemId)) return;
      cancelledRef.current.delete(itemId);

      let signed: SignUploadResult | undefined;
      const cached = signedRef.current.get(itemId);
      if (
        reuseSigned &&
        cached &&
        Date.parse(cached.expiresAt) > Date.now() + 1_000
      ) {
        signed = cached;
      } else {
        updateItem(itemId, {
          status: "signing",
          progress: 0,
          uploadId: null,
          error: null,
        });
        onBeforeSign?.();
        try {
          signed = await signHistoryUpload({
            purpose: "medical_history",
            filename: file.name,
            mimeType,
            byteSize: file.size,
          });
        } catch (error) {
          onAfterSignAttempt?.(isSessionExpired(error));
          if (removedRef.current.has(itemId)) return;
          updateItem(itemId, {
            status: "failed",
            progress: null,
            error: mapSignError(error),
          });
          return;
        }
        onAfterSignAttempt?.(false);
        if (removedRef.current.has(itemId)) return;
        signedRef.current.set(itemId, signed);
      }

      if (!signed) return;

      if (cancelledRef.current.has(itemId)) {
        updateItem(itemId, {
          status: "failed",
          progress: null,
          error: "Upload cancelled. You can retry or remove this file.",
        });
        return;
      }

      updateItem(itemId, {
        status: "uploading",
        progress: 0,
        uploadId: signed.uploadId,
        error: null,
      });

      try {
        const handle = putFileToSignedUrl({
          uploadUrl: signed.uploadUrl,
          headers: signed.headers,
          file,
          onProgress: (progress) => {
            if (!removedRef.current.has(itemId)) {
              updateItem(itemId, { progress: progress.percent });
            }
          },
        });
        abortsRef.current.set(itemId, handle.abort);
        await handle.promise;
        abortsRef.current.delete(itemId);
        if (removedRef.current.has(itemId)) return;
        updateItem(itemId, {
          status: "ready",
          progress: 100,
          uploadId: signed.uploadId,
          error: null,
        });
      } catch (error) {
        abortsRef.current.delete(itemId);
        if (removedRef.current.has(itemId)) return;
        updateItem(itemId, {
          status: "failed",
          progress: null,
          error: mapPutError(error),
        });
      }
    },
    [updateItem, onBeforeSign, onAfterSignAttempt],
  );

  const addFiles = useCallback(
    (fileList: FileList | readonly File[]): void => {
      const files = Array.from(fileList);
      if (files.length === 0) return;
      setQueueError(null);

      const remaining = MAX_HISTORY_UPLOADS - itemsRef.current.length;
      if (remaining <= 0 || files.length > remaining) {
        setQueueError(
          `You can attach up to ${MAX_HISTORY_UPLOADS} files. Remove a file before adding more.`,
        );
      }
      const accepted = files.slice(0, Math.max(0, remaining));
      if (accepted.length === 0) return;

      const newItems: HistoryUploadItem[] = [];
      const validStarts: Array<{
        id: string;
        file: File;
        mimeType: HistoryUploadMimeType;
      }> = [];

      for (const file of accepted) {
        const validation = validateHistoryFile(file);
        nextIdRef.current += 1;
        const id = `upload-${Date.now()}-${nextIdRef.current}`;
        if (validation.ok) {
          newItems.push({
            id,
            name: file.name,
            size: file.size,
            mimeType: validation.mimeType,
            status: "signing",
            progress: 0,
            uploadId: null,
            error: null,
          });
          filesRef.current.set(id, file);
          validStarts.push({ id, file, mimeType: validation.mimeType });
        } else {
          newItems.push({
            id,
            name: file.name,
            size: file.size,
            mimeType: null,
            status: "failed",
            progress: null,
            uploadId: null,
            error: validation.message,
          });
        }
      }

      applyItems((current) => [...current, ...newItems]);
      for (const start of validStarts) {
        void processItem(start.id, start.file, start.mimeType, false);
      }
    },
    [applyItems, processItem],
  );

  const removeItem = useCallback(
    (id: string): void => {
      removedRef.current.add(id);
      cancelledRef.current.delete(id);
      abortsRef.current.get(id)?.();
      abortsRef.current.delete(id);
      filesRef.current.delete(id);
      signedRef.current.delete(id);
      setQueueError(null);
      applyItems((current) => current.filter((item) => item.id !== id));
    },
    [applyItems],
  );

  const cancelItem = useCallback(
    (id: string): void => {
      const abort = abortsRef.current.get(id);
      if (abort) {
        abort();
        return;
      }
      const item = itemsRef.current.find((candidate) => candidate.id === id);
      if (!item) return;
      if (item.status === "signing") {
        cancelledRef.current.add(id);
        markCancelled(id);
      }
    },
    [markCancelled],
  );

  const retryItem = useCallback(
    (id: string): void => {
      const item = itemsRef.current.find((candidate) => candidate.id === id);
      if (!item || item.status !== "failed" || !item.mimeType) return;
      const file = filesRef.current.get(id);
      if (!file) return;
      void processItem(id, file, item.mimeType, true);
    },
    [processItem],
  );

  const dismissQueueError = useCallback(() => setQueueError(null), []);

  const resetUploads = useCallback((): void => {
    for (const [id, abort] of abortsRef.current) {
      removedRef.current.add(id);
      abort();
    }
    abortsRef.current.clear();
    filesRef.current.clear();
    signedRef.current.clear();
    cancelledRef.current.clear();
    removedRef.current.clear();
    setQueueError(null);
    applyItems(() => []);
  }, [applyItems]);

  const readyUploadIds = useMemo(
    () =>
      items
        .filter((item) => item.status === "ready" && item.uploadId !== null)
        .map((item) => item.uploadId as string),
    [items],
  );
  const hasInFlight = items.some(
    (item) => item.status === "signing" || item.status === "uploading",
  );
  const hasReady = readyUploadIds.length > 0;
  const hasFailed = items.some((item) => item.status === "failed");

  return {
    items,
    queueError,
    dismissQueueError,
    addFiles,
    removeItem,
    cancelItem,
    retryItem,
    resetUploads,
    readyUploadIds,
    hasInFlight,
    hasReady,
    hasFailed,
  };
}

export type HistoryUploadController = ReturnType<typeof useHistoryUpload>;
