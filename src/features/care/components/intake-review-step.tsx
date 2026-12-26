"use client";

import Link from "next/link";
import { AlertCircle, CheckCircle2, FileText, Phone } from "lucide-react";

import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Card,
  CardContent,
  Checkbox,
  Label,
} from "@/shared/components";
import { formatFileSize } from "@/shared/lib/format";

import type { IntakeDetailsValues } from "../api/schemas";
import type { HistoryUploadItem } from "../hooks/use-history-upload";

export interface IntakeReviewStepProps {
  details: IntakeDetailsValues;
  notes: string;
  files: readonly HistoryUploadItem[];
  consent: boolean;
  consentError: string | null;
  onConsentChange: (checked: boolean) => void;
  onEditDetails: () => void;
  onEditHistory: () => void;
  onBack: () => void;
  onSubmit: () => void;
  submitting: boolean;
  serverError: string | null;
  phone: string;
  phoneHref: string;
}

function addressSummary(details: IntakeDetailsValues): string | null {
  const parts = [
    details.addressLine1,
    details.addressLine2,
    details.city,
    details.postalCode,
    details.country,
  ]
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : null;
}

export function IntakeReviewStep({
  details,
  notes,
  files,
  consent,
  consentError,
  onConsentChange,
  onEditDetails,
  onEditHistory,
  onBack,
  onSubmit,
  submitting,
  serverError,
  phone,
  phoneHref,
}: IntakeReviewStepProps) {
  const address = addressSummary(details);
  const readyFiles = files.filter((file) => file.status === "ready");

  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      {serverError ? (
        <Alert variant="destructive" role="alert">
          <AlertCircle aria-hidden="true" />
          <AlertTitle>We could not send your intake</AlertTitle>
          <AlertDescription>
            <p>{serverError}</p>
            <p>
              Need help now?{" "}
              <a href={phoneHref} className="font-semibold underline">
                Call {phone}
              </a>
            </p>
          </AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardContent className="space-y-3 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h3 className="text-base font-semibold text-text-primary">
              Your details
            </h3>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onEditDetails}
            >
              Edit details
            </Button>
          </div>
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-text-secondary">Name</dt>
              <dd className="text-text-primary">{details.contactName.trim()}</dd>
            </div>
            <div>
              <dt className="text-text-secondary">Phone</dt>
              <dd className="text-text-primary">{details.contactPhone.trim()}</dd>
            </div>
            <div>
              <dt className="text-text-secondary">Email</dt>
              <dd className="break-all text-text-primary">
                {details.contactEmail.trim()}
              </dd>
            </div>
            <div>
              <dt className="text-text-secondary">Client status</dt>
              <dd className="text-text-primary">
                {details.existingClient
                  ? "Already has a file with the clinic"
                  : "New client"}
              </dd>
            </div>
            {address ? (
              <div className="sm:col-span-2">
                <dt className="text-text-secondary">Address</dt>
                <dd className="text-text-primary">{address}</dd>
              </div>
            ) : null}
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h3 className="text-base font-semibold text-text-primary">
              Medical history
            </h3>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onEditHistory}
            >
              Edit medical history
            </Button>
          </div>
          <div className="space-y-1 text-sm">
            <p className="text-text-secondary">Notes</p>
            <p className="whitespace-pre-wrap text-text-primary">
              {notes.trim() || "No notes provided."}
            </p>
          </div>
          <div className="space-y-2 text-sm">
            <p className="text-text-secondary">Files</p>
            {readyFiles.length === 0 ? (
              <p className="text-text-primary">No files attached.</p>
            ) : (
              <ul className="space-y-2">
                {readyFiles.map((file) => (
                  <li
                    key={file.id}
                    className="flex items-center gap-2 rounded-md border border-border-primary bg-bg-primary p-2.5"
                  >
                    <FileText
                      aria-hidden="true"
                      className="size-4 shrink-0 text-sage-600"
                    />
                    <span className="min-w-0 flex-1 break-all font-medium text-text-primary">
                      {file.name}
                    </span>
                    <span className="text-xs text-text-secondary">
                      {formatFileSize(file.size)}
                    </span>
                    <CheckCircle2
                      aria-hidden="true"
                      className="size-4 shrink-0 text-success"
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="space-y-1 rounded-lg border border-info-border bg-info-bg p-4 text-sm text-info">
        <p className="font-semibold">Pets are added by the clinic</p>
        <p className="text-text-primary">
          Our team adds your pet records when reviewing your intake. Mention
          your pets&apos; names and details in the notes above if helpful.
        </p>
      </div>

      <div className="flex items-start gap-3">
        <Checkbox
          id="intake-consent"
          checked={consent}
          onCheckedChange={(checked) => onConsentChange(checked === true)}
          aria-invalid={Boolean(consentError)}
          aria-describedby={consentError ? "intake-consent-error" : undefined}
        />
        <div className="space-y-1 leading-tight">
          <Label htmlFor="intake-consent" className="font-normal">
            I agree that the clinic may contact me about this intake and review
            the files I upload.
          </Label>
          <p className="text-sm text-text-secondary">
            Read our{" "}
            <Link
              href="/privacy"
              className="font-medium text-brand underline underline-offset-4"
            >
              privacy policy
            </Link>
            .
          </p>
          {consentError ? (
            <p
              id="intake-consent-error"
              role="alert"
              className="flex items-start gap-1.5 text-sm text-destructive"
            >
              <AlertCircle
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0"
              />
              {consentError}
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={onBack}
          disabled={submitting}
        >
          Back
        </Button>
        <Button
          type="submit"
          variant="primary"
          size="lg"
          disabled={submitting}
          aria-busy={submitting}
        >
          {submitting ? "Sending intake..." : "Send intake"}
        </Button>
        <a
          href={phoneHref}
          className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand underline-offset-4 hover:underline"
        >
          <Phone aria-hidden="true" className="size-4" />
          Need help? Call {phone}
        </a>
      </div>
    </form>
  );
}
