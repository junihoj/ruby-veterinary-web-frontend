"use client";

import Link from "next/link";
import { AlertCircle, Phone, Upload } from "lucide-react";
import { useRef } from "react";

import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
} from "@/shared/components";

import type { HistoryUploadController } from "../hooks/use-history-upload";
import { UploadedFilesList } from "./uploaded-files-list";

export interface HistoryUploadFieldProps {
  upload: HistoryUploadController;
  phone: string;
  phoneHref: string;
  signedIn: boolean;
  authPending: boolean;
  onSaveDraftBeforeLogin: () => void;
}

export function HistoryUploadField({
  upload,
  phone,
  phoneHref,
  signedIn,
  authPending,
  onSaveDraftBeforeLogin,
}: HistoryUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  if (authPending) {
    return (
      <p role="status" className="text-sm text-text-secondary">
        Checking your sign-in for file uploads...
      </p>
    );
  }

  if (!signedIn) {
    return (
      <div className="space-y-3 rounded-lg border border-warning-border bg-warning-bg p-4 text-sm text-warning">
        <p className="font-semibold text-warning">
          Sign in to attach medical history
        </p>
        <p className="text-text-primary">
          You can submit this intake without files. Sign in first to add PDF or
          JPEG records and track this intake online afterwards.
        </p>
        <p className="text-text-primary">
          Files you choose before signing in can&apos;t be carried across the
          sign-in page - you&apos;ll be asked to select them again.
        </p>
        <Button asChild variant="primary">
          <Link
            href="/login?returnTo=%2Fintake"
            onClick={onSaveDraftBeforeLogin}
          >
            Sign in to upload files
          </Link>
        </Button>
        <p className="text-text-secondary">
          Submitting while signed out still works, but you won&apos;t be able to
          check its status online.{" "}
          <a
            href={phoneHref}
            className="font-semibold text-brand underline-offset-4 hover:underline"
          >
            Call {phone}
          </a>{" "}
          with your reference if you need an update.
        </p>
      </div>
    );
  }

  const readyCount = upload.readyUploadIds.length;

  return (
    <div className="space-y-4">
      <div
        className="space-y-3 rounded-lg border-2 border-dashed border-border-secondary bg-bg-warm p-5 text-center sm:p-8"
        onDragOver={(event) => {
          event.preventDefault();
        }}
        onDrop={(event) => {
          event.preventDefault();
          upload.addFiles(event.dataTransfer.files);
        }}
      >
        <Upload
          aria-hidden="true"
          className="mx-auto size-8 text-sage-600"
        />
        <p className="text-base font-semibold text-text-primary">
          Add medical history files
        </p>
        <p id="history-upload-hint" className="text-sm text-text-secondary">
          PDF or JPEG · up to 10 MB per file · up to 8 files. Optional - skip if
          you don&apos;t have them.
        </p>
        <input
          ref={inputRef}
          id="history-files"
          type="file"
          multiple
          accept=".pdf,.jpg,.jpeg,application/pdf,image/jpeg"
          className="sr-only"
          aria-label="Medical history files"
          aria-describedby="history-upload-hint"
          onChange={(event) => {
            if (event.target.files) upload.addFiles(event.target.files);
            event.target.value = "";
          }}
        />
        <Button
          type="button"
          variant="outline"
          onClick={() => inputRef.current?.click()}
        >
          Choose files
        </Button>
      </div>

      {upload.queueError ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertTitle>Too many files</AlertTitle>
          <AlertDescription>
            <p>{upload.queueError}</p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={upload.dismissQueueError}
            >
              Dismiss
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {readyCount > 0 ? (
        <div
          role="status"
          className="space-y-1 rounded-lg border border-success-border bg-success-bg p-4 text-success"
        >
          <p className="text-base font-semibold">
            {readyCount} {readyCount === 1 ? "file" : "files"} uploaded
          </p>
          <p className="text-sm text-text-primary">
            Ready to send with your intake. Our team will check them during
            review.
          </p>
        </div>
      ) : null}

      <UploadedFilesList
        items={upload.items}
        onRemove={upload.removeItem}
        onRetry={upload.retryItem}
        onCancel={upload.cancelItem}
      />

      {upload.hasFailed ? (
        <p className="flex flex-wrap items-center gap-2 text-sm text-text-secondary">
          <AlertCircle aria-hidden="true" className="size-4 text-error" />
          Having trouble uploading? Retry, remove the file, or submit without
          it.{" "}
          <a
            href={phoneHref}
            className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-brand underline-offset-4 hover:underline"
          >
            <Phone aria-hidden="true" className="size-4" />
            Call {phone}
          </a>
        </p>
      ) : null}
    </div>
  );
}
