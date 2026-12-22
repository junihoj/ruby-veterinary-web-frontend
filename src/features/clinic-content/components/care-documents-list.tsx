import { Download, FileText, Phone } from "lucide-react";

import { Button, Card, CardContent } from "@/shared/components";
import { formatClinicDate } from "@/shared/lib/format-date";

import type { ClinicDocumentSummary } from "../api/types";

export interface CareDocumentsListProps {
  documents: readonly ClinicDocumentSummary[];
  phone: string;
  phoneHref: string;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatLabel(mimeType: string): string {
  if (mimeType === "application/pdf") return "PDF";
  const subtype = mimeType.split("/")[1];
  return subtype ? subtype.toUpperCase() : "File";
}

export function CareDocumentsList({
  documents,
  phone,
  phoneHref,
}: CareDocumentsListProps) {
  if (documents.length === 0) return null;
  return (
    <Card>
      <CardContent className="space-y-4 p-6 sm:p-8">
        <div className="space-y-1">
          <h2 className="text-2xl font-semibold tracking-tight text-text-primary">
            Care documents &amp; forms
          </h2>
          <p className="text-sm text-text-secondary">
            Helpful sheets before and after your visit. Downloads open in a new
            tab.
          </p>
        </div>
        <ul className="divide-y divide-border-primary">
          {documents.map((doc) => {
            const meta = [
              formatLabel(doc.mimeType),
              formatBytes(doc.byteSize),
              doc.updatedAt ? `Updated ${formatClinicDate(doc.updatedAt)}` : null,
            ]
              .filter(Boolean)
              .join(" · ");
            return (
              <li
                key={doc.id}
                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3">
                  <FileText
                    aria-hidden="true"
                    className="mt-0.5 size-5 shrink-0 text-sage-600"
                  />
                  <div className="min-w-0 space-y-1">
                    <h3 className="font-semibold text-text-primary">
                      {doc.title}
                    </h3>
                    {doc.description ? (
                      <p className="text-sm text-text-secondary">
                        {doc.description}
                      </p>
                    ) : null}
                    <p className="text-xs text-text-secondary">{meta}</p>
                  </div>
                </div>
                <Button asChild variant="secondary" size="sm" className="shrink-0">
                  <a
                    href={`/api/documents/${encodeURIComponent(doc.id)}/download`}
                    target="_blank"
                    rel="noreferrer noopener"
                    aria-label={`Download ${doc.title} (${formatLabel(doc.mimeType)}${doc.byteSize ? `, ${formatBytes(doc.byteSize)}` : ""})`}
                  >
                    <Download aria-hidden="true" />
                    Download
                  </a>
                </Button>
              </li>
            );
          })}
        </ul>
        <p className="text-sm text-text-secondary">
          Need a different format?{" "}
          <a
            href={phoneHref}
            className="inline-flex items-center gap-1 font-semibold text-brand underline-offset-4 hover:underline"
          >
            <Phone aria-hidden="true" className="size-4" />
            Call {phone}
          </a>
        </p>
      </CardContent>
    </Card>
  );
}
