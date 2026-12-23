"use client";

import { useQuery } from "@tanstack/react-query";
import { Download, FileText, RefreshCw } from "lucide-react";
import { useState } from "react";

import { AppError } from "@/shared/api/errors";
import { Button } from "@/shared/components";
import { queryKeys } from "@/shared/config/query-keys";
import { formatFileSize, safeHttpUrl } from "@/shared/lib/format";
import { assignLocation } from "@/shared/lib/navigation";
import { formatClinicDate } from "@/shared/lib/format-date";

import { issueDownloadUrl, listOrderDownloads } from "../api/client";
import type { OrderDownloadFileGrant, OrderSummary } from "../api/types";

interface DownloadError {
  message: string;
  showPhone: boolean;
}

function describeDownloadError(error: unknown, phone: string): DownloadError {
  if (!(error instanceof AppError)) {
    return {
      message: `We could not prepare that download. Please try again or call ${phone}.`,
      showPhone: true,
    };
  }
  if (error.code === "DOWNLOAD_NOT_AVAILABLE" || error.status === 403) {
    return {
      message: `This download is no longer available. Call ${phone} if you need help.`,
      showPhone: true,
    };
  }
  if (error.status === 404) {
    return {
      message: `We couldn't find that download. Call ${phone} if you need help.`,
      showPhone: true,
    };
  }
  if (error.status === 429) {
    return {
      message: "Too many requests. Please wait a moment and try again.",
      showPhone: false,
    };
  }
  if (error.status >= 500) {
    return {
      message: `${error.message} If you need help now, call ${phone}.`,
      showPhone: true,
    };
  }
  return { message: error.message, showPhone: false };
}

function remainingLabel(grant: OrderDownloadFileGrant): string {
  if (grant.revoked) return "No longer available";
  if (grant.maxDownloads === null || grant.remainingDownloads === null) {
    return "Unlimited downloads";
  }
  return `${grant.remainingDownloads} of ${grant.maxDownloads} downloads remaining`;
}

function grantIsUnavailable(grant: OrderDownloadFileGrant): boolean {
  if (grant.revoked) return true;
  if (
    grant.expiresAt &&
    new Date(grant.expiresAt).getTime() <= Date.now()
  ) {
    return true;
  }
  return grant.remainingDownloads !== null && grant.remainingDownloads <= 0;
}

export interface OrderDownloadsListProps {
  order: OrderSummary;
  phone: string;
  phoneHref: string;
}

export function OrderDownloadsList(props: OrderDownloadsListProps) {
  if (props.order.downloads.length === 0) return null;
  return <OrderDownloadsListContent {...props} />;
}

function OrderDownloadsListContent({
  order,
  phone,
  phoneHref,
}: OrderDownloadsListProps) {
  const [error, setError] = useState<DownloadError | null>(null);
  const [pendingGrantId, setPendingGrantId] = useState<string | null>(null);

  const downloadsQuery = useQuery<OrderDownloadFileGrant[]>({
    queryKey: queryKeys.orders.downloads(order.id),
    queryFn: () => listOrderDownloads(order.id),
    retry: false,
    staleTime: 0,
  });

  async function handleDownload(grant: OrderDownloadFileGrant) {
    if (pendingGrantId || grantIsUnavailable(grant)) return;
    setPendingGrantId(grant.grantId);
    setError(null);
    try {
      const result = await issueDownloadUrl(grant.grantId);
      const url = safeHttpUrl(result.url);
      if (!url) {
        setError({
          message: `We could not prepare that download. Please try again or call ${phone}.`,
          showPhone: true,
        });
        return;
      }
      void downloadsQuery.refetch();
      assignLocation(url);
    } catch (caught) {
      setError(describeDownloadError(caught, phone));
      if (
        caught instanceof AppError &&
        (caught.code === "DOWNLOAD_NOT_AVAILABLE" || caught.status === 403)
      ) {
        void downloadsQuery.refetch();
      }
    } finally {
      setPendingGrantId(null);
    }
  }

  return (
    <section
      aria-labelledby="order-downloads-heading"
      className="space-y-4 rounded-lg border border-border-primary bg-bg-elevated p-5"
    >
      <div className="flex items-center gap-2">
        <Download aria-hidden="true" className="size-5 text-sage-600" />
        <h2
          id="order-downloads-heading"
          className="text-lg font-semibold text-text-primary"
        >
          Downloads
        </h2>
      </div>

      {downloadsQuery.isPending ? (
        <p role="status" className="text-sm text-text-secondary">
          Loading your downloads...
        </p>
      ) : downloadsQuery.isError ? (
        <div
          role="alert"
          className="space-y-3 rounded-md border border-error-border bg-error-bg p-3 text-sm text-error"
        >
          <p>
            We could not load your downloads just now. Please try again or call{" "}
            {phone}.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void downloadsQuery.refetch()}
            disabled={downloadsQuery.isFetching}
          >
            <RefreshCw aria-hidden="true" />
            Try again
          </Button>
        </div>
      ) : (downloadsQuery.data ?? []).length === 0 ? (
        <p className="text-sm text-text-secondary">
          No download files are available for this order. Call {phone} if you
          expected a file.
        </p>
      ) : (
        <ul className="divide-y divide-border-primary">
          {(downloadsQuery.data ?? []).map((grant) => {
            const unavailable = grantIsUnavailable(grant);
            const pending = pendingGrantId === grant.grantId;
            return (
              <li
                key={grant.grantId}
                className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0 space-y-1">
                  <p className="flex items-center gap-2 font-medium text-text-primary">
                    <FileText
                      aria-hidden="true"
                      className="size-4 shrink-0 text-sage-600"
                    />
                    <span className="break-all">{grant.fileName}</span>
                  </p>
                  <p className="text-xs text-text-secondary">
                    {formatFileSize(grant.fileSizeBytes)} -{" "}
                    {remainingLabel(grant)}
                  </p>
                  {grant.expiresAt ? (
                    <p className="text-xs text-text-secondary">
                      Available until {formatClinicDate(grant.expiresAt)}
                    </p>
                  ) : null}
                  {grant.revoked ? (
                    <p className="text-xs font-medium text-error">
                      This download has been revoked.
                    </p>
                  ) : null}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void handleDownload(grant)}
                  disabled={unavailable || pending}
                  aria-label={`Download ${grant.fileName}`}
                >
                  <Download aria-hidden="true" />
                  {pending ? "Preparing..." : "Download"}
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      {error ? (
        <div
          role="alert"
          className="space-y-2 rounded-md border border-error-border bg-error-bg p-3 text-sm text-error"
        >
          <p>{error.message}</p>
          {error.showPhone ? (
            <a
              href={phoneHref}
              className="inline-flex min-h-9 items-center font-semibold underline underline-offset-4"
            >
              Call {phone}
            </a>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
