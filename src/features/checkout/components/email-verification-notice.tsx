"use client";

import Link from "next/link";
import { MailWarning, Phone } from "lucide-react";
import { useState } from "react";

import { resendVerificationEmail } from "@/features/auth";
import { AppError } from "@/shared/api/errors";
import { Button } from "@/shared/components";

export interface EmailVerificationNoticeProps {
  phone: string;
  phoneHref: string;
  reason?: "rx" | "checkout";
}

export function EmailVerificationNotice({
  phone,
  phoneHref,
  reason = "checkout",
}: EmailVerificationNoticeProps) {
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function handleResend() {
    if (sending) return;
    setSending(true);
    setMessage(null);
    setError(null);
    try {
      await resendVerificationEmail();
      setMessage(
        `Verification email sent. Check your inbox - if it doesn't arrive, call ${phone}.`,
      );
    } catch (caught) {
      setMessage(null);
      if (caught instanceof AppError) {
        setError(
          caught.status === 429
            ? "Too many attempts. Please wait a moment and try again."
            : `${caught.message} If you need help, call ${phone}.`,
        );
      } else {
        setError(
          `We could not resend the verification email. Please try again or call ${phone}.`,
        );
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <section
      role="alert"
      aria-labelledby="email-verification-heading"
      className="space-y-3 rounded-lg border border-warning-border bg-warning-bg p-4 text-sm text-warning"
    >
      <h2
        id="email-verification-heading"
        className="flex items-center gap-2 text-base font-semibold"
      >
        <MailWarning aria-hidden="true" className="size-4" />
        Verify your email to continue
      </h2>
      <p className="text-text-primary">
        {reason === "rx"
          ? "Prescription orders need a verified email so we can send your vet approval and payment link."
          : "Your email address needs to be verified before we can place this order or start payment."}{" "}
        You have not been charged.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button asChild variant="primary" size="sm">
          <Link href="/verify-email">Verify email address</Link>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void handleResend()}
          disabled={sending}
          aria-busy={sending}
        >
          {sending ? "Sending..." : "Resend verification email"}
        </Button>
        <a
          href={phoneHref}
          className="inline-flex min-h-9 items-center gap-1.5 font-semibold text-brand underline-offset-4 hover:underline"
        >
          <Phone aria-hidden="true" className="size-4" />
          Call {phone}
        </a>
      </div>
      {message ? (
        <p role="status" className="text-success">
          {message}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-error">
          {error}
        </p>
      ) : null}
    </section>
  );
}
