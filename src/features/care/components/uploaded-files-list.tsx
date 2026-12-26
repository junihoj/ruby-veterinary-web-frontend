"use client";

import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  RefreshCcw,
  X,
} from "lucide-react";

import { Button, Progress } from "@/shared/components";
import { formatFileSize } from "@/shared/lib/format";

import type { HistoryUploadItem } from "../hooks/use-history-upload";

export interface UploadedFilesListProps {
  items: readonly HistoryUploadItem[];
  onRemove: (id: string) => void;
  onRetry: (id: string) => void;
  onCancel: (id: string) => void;
}

function mimeLabel(mimeType: string | null): string {
  if (mimeType === "application/pdf") return "PDF";
  if (mimeType === "image/jpeg") return "JPEG";
  return "File";
}

export function UploadedFilesList({
  items,
  onRemove,
  onRetry,
  onCancel,
}: UploadedFilesListProps) {
  if (items.length === 0) return null;

  return (
    <ul className="space-y-3" aria-label="Selected medical history files">
      {items.map((item) => {
        const Icon = item.mimeType === "image/jpeg" ? ImageIcon : FileText;
        const busy =
          item.status === "signing" || item.status === "uploading";
        return (
          <li
            key={item.id}
            className="space-y-2 rounded-lg border border-border-primary bg-bg-elevated p-3 sm:p-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                <Icon
                  aria-hidden="true"
                  className="mt-0.5 size-5 shrink-0 text-sage-600"
                />
                <div className="min-w-0 space-y-0.5">
                  <p className="break-all text-sm font-semibold text-text-primary">
                    {item.name}
                  </p>
                  <p className="text-xs text-text-secondary">
                    {mimeLabel(item.mimeType)} · {formatFileSize(item.size)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {item.status === "ready" ? (
                  <>
                    <span className="inline-flex items-center gap-1 rounded-full border border-success-border bg-success-bg px-2.5 py-1 text-xs font-semibold text-success">
                      <CheckCircle2 aria-hidden="true" className="size-3.5" />
                      Uploaded
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => onRemove(item.id)}
                      aria-label={`Remove ${item.name}`}
                    >
                      <X aria-hidden="true" />
                      Remove
                    </Button>
                  </>
                ) : null}
                {busy ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onCancel(item.id)}
                    aria-label={`Cancel upload of ${item.name}`}
                  >
                    <X aria-hidden="true" />
                    Cancel
                  </Button>
                ) : null}
                {item.status === "failed" ? (
                  <>
                    {item.mimeType ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => onRetry(item.id)}
                        aria-label={`Retry upload of ${item.name}`}
                      >
                        <RefreshCcw aria-hidden="true" />
                        Retry
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => onRemove(item.id)}
                      aria-label={`Remove ${item.name}`}
                    >
                      <X aria-hidden="true" />
                      Remove
                    </Button>
                  </>
                ) : null}
              </div>
            </div>

            {item.status === "signing" ? (
              <p role="status" className="text-xs text-text-secondary">
                Preparing upload for {item.name}...
              </p>
            ) : null}

            {item.status === "uploading" ? (
              <div className="space-y-1.5">
                <Progress
                  value={item.progress ?? 0}
                  aria-label={`Upload progress for ${item.name}`}
                />
                <p role="status" className="text-xs text-text-secondary">
                  Uploading {item.name}, {item.progress ?? 0} percent
                </p>
              </div>
            ) : null}

            {item.status === "ready" ? (
              <p className="text-xs text-text-secondary">
                Ready to send with your intake. The clinic checks files during
                review.
              </p>
            ) : null}

            {item.status === "failed" && item.error ? (
              <p
                role="alert"
                className="flex items-start gap-1.5 rounded-md border border-error-border bg-error-bg p-2.5 text-sm text-error"
              >
                <AlertCircle
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0"
                />
                {item.error}
              </p>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
