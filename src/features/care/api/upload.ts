"use client";

import { safeHttpUrl } from "@/shared/lib/format";

export interface UploadProgress {
  loaded: number;
  total: number;
  /** Whole-number percentage from 0 to 100. */
  percent: number;
}

export interface PutSignedFileOptions {
  uploadUrl: string;
  headers: Record<string, string>;
  file: Blob;
  onProgress?: (progress: UploadProgress) => void;
  timeoutMs?: number;
}

export class UploadAbortedError extends Error {
  constructor() {
    super("Upload cancelled.");
    this.name = "UploadAbortedError";
  }
}

export class UploadFailedError extends Error {
  readonly status: number;

  constructor(status: number, message?: string) {
    super(
      message ??
        (status > 0
          ? `Upload failed with status ${status}.`
          : "Upload failed because the storage service could not be reached."),
    );
    this.name = "UploadFailedError";
    this.status = status;
  }
}

export interface UploadHandle {
  promise: Promise<void>;
  abort: () => void;
}

/**
 * Direct browser PUT to a BFF-validated presigned storage URL. Never sends
 * cookies, CSRF tokens or API credentials; only the API-provided headers are
 * attached. XHR is used so real upload progress and cancellation are possible.
 */
export function putFileToSignedUrl(
  options: PutSignedFileOptions,
): UploadHandle {
  const xhr = new XMLHttpRequest();
  let settled = false;
  let abortRequested = false;
  let abortInternal: () => void = () => {};

  const promise = new Promise<void>((resolve, reject) => {
    const url = safeHttpUrl(options.uploadUrl);
    if (!url) {
      settled = true;
      reject(
        new UploadFailedError(
          0,
          "The upload link was not valid. Please try again or call the clinic.",
        ),
      );
      return;
    }

    const finish = (callback: () => void) => {
      if (settled) return;
      settled = true;
      callback();
    };

    abortInternal = () => {
      if (settled || abortRequested) return;
      abortRequested = true;
      try {
        xhr.abort();
      } catch {
        // Ignore abort errors from an already finished request.
      }
      finish(() => reject(new UploadAbortedError()));
    };

    xhr.open("PUT", url, true);
    // Storage is a different origin and must never receive browser cookies.
    xhr.withCredentials = false;
    xhr.timeout = options.timeoutMs ?? 120_000;

    for (const [name, value] of Object.entries(options.headers)) {
      xhr.setRequestHeader(name, value);
    }

    xhr.upload.onprogress = (event) => {
      if (!options.onProgress) return;
      const total = event.total > 0 ? event.total : options.file.size;
      if (total <= 0) return;
      const loaded = Math.min(Math.max(event.loaded, 0), total);
      options.onProgress({
        loaded,
        total,
        percent: Math.max(0, Math.min(100, Math.round((loaded / total) * 100))),
      });
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        finish(() => {
          options.onProgress?.({
            loaded: options.file.size,
            total: options.file.size,
            percent: 100,
          });
          resolve();
        });
        return;
      }
      finish(() =>
        reject(
          new UploadFailedError(
            xhr.status,
            xhr.status === 403 || xhr.status === 404
              ? "The upload link expired or was rejected. Please try again."
              : undefined,
          ),
        ),
      );
    };
    xhr.onerror = () =>
      finish(() =>
        reject(
          new UploadFailedError(
            0,
            "We could not finish uploading this file. Check your connection and try again.",
          ),
        ),
      );
    xhr.ontimeout = () =>
      finish(() =>
        reject(
          new UploadFailedError(
            0,
            "The upload took too long. Check your connection and try again.",
          ),
        ),
      );
    xhr.onabort = () => finish(() => reject(new UploadAbortedError()));

    if (abortRequested) {
      finish(() => reject(new UploadAbortedError()));
      return;
    }

    try {
      xhr.send(options.file);
    } catch {
      finish(() =>
        reject(
          new UploadFailedError(
            0,
            "We could not start the upload. Please try again or call the clinic.",
          ),
        ),
      );
    }
  });

  return {
    promise,
    abort: () => abortInternal(),
  };
}
