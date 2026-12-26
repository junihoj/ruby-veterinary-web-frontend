import Link from "next/link";
import { CheckCircle2, Phone } from "lucide-react";

import { Button, Card, CardContent } from "@/shared/components";

import type { IntakeSubmissionResult } from "../api/schemas";
import { CareEmergencyNote } from "./care-emergency-note";

export interface IntakeConfirmationProps {
  result: IntakeSubmissionResult;
  contactName: string;
  signedIn: boolean;
  phone: string;
  phoneHref: string;
  onStartOver: () => void;
}

function statusLabel(status: string): string {
  return status.replaceAll("_", " ");
}

export function IntakeConfirmation({
  result,
  contactName,
  signedIn,
  phone,
  phoneHref,
  onStartOver,
}: IntakeConfirmationProps) {
  const statusHref = `/intake/status?id=${encodeURIComponent(result.intakeSubmissionId)}`;
  return (
    <Card>
      <CardContent className="space-y-5 p-6 sm:p-8">
        <div className="flex flex-col items-center gap-3 text-center sm:flex-row sm:items-start sm:text-left">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-success-bg text-success">
            <CheckCircle2 aria-hidden="true" className="size-7" />
          </span>
          <div className="space-y-1">
            <h2 className="text-2xl font-semibold text-text-primary">
              Intake received
            </h2>
            <p className="text-sm leading-relaxed text-text-secondary" role="status">
              Thanks{contactName.trim() ? `, ${contactName.trim()}` : ""}.
              We&apos;ve received your new-client intake. This isn&apos;t an
              appointment or a client record yet - our team will review your
              details during opening hours and contact you using the details
              you provided.
            </p>
          </div>
        </div>

        <dl className="grid gap-2 rounded-lg border border-border-primary bg-bg-warm p-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-text-secondary">Intake reference</dt>
            <dd className="break-all font-mono text-text-primary">
              {result.intakeSubmissionId}
            </dd>
          </div>
          <div>
            <dt className="text-text-secondary">Status</dt>
            <dd className="capitalize text-text-primary">
              {statusLabel(result.status)}
            </dd>
          </div>
        </dl>

        {signedIn ? (
          <div className="space-y-2 rounded-lg border border-sage-200 bg-sage-50 p-4 text-sm text-text-secondary dark:border-sage-800 dark:bg-bg-secondary">
            <p className="font-semibold text-text-primary">
              Track this intake online
            </p>
            <p>
              You were signed in when you submitted, so you can check the
              current status from your account.
            </p>
            <Button asChild variant="primary">
              <Link href={statusHref}>Check intake status</Link>
            </Button>
          </div>
        ) : (
          <div className="space-y-2 rounded-lg border border-warning-border bg-warning-bg p-4 text-sm text-warning">
            <p className="font-semibold">Keep your reference</p>
            <p className="text-text-primary">
              You submitted without signing in, so this intake can&apos;t be
              checked online. Call the clinic with your reference if you need an
              update. Signing in before submitting would let you track it
              online.
            </p>
          </div>
        )}

        <CareEmergencyNote phone={phone} phoneHref={phoneHref} />

        <div className="flex flex-wrap items-center gap-3">
          <Button asChild variant="brand-emergency">
            <a href={phoneHref}>
              <Phone aria-hidden="true" />
              Call now - {phone}
            </a>
          </Button>
          {signedIn ? null : (
            <Button asChild variant="outline">
              <Link href="/intake">Submit an intake while signed in</Link>
            </Button>
          )}
          <Button type="button" variant="outline" onClick={onStartOver}>
            Start another intake
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
