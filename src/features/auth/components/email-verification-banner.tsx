"use client";

import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { AlertCircle, MailWarning } from "lucide-react";
import { useState } from "react";

import { AppError } from "@/shared/api/errors";

import { resendVerificationEmail } from "../api/client";
import { useAuthSession } from "../hooks/use-auth-session";

export interface EmailVerificationBannerProps {
  phone: string;
  phoneHref: string;
}

/** Client-only banner for signed-in users whose email is not verified yet. */
export function EmailVerificationBanner({
  phone,
  phoneHref,
}: EmailVerificationBannerProps) {
  const { data } = useAuthSession();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const resendMutation = useMutation({
    mutationFn: resendVerificationEmail,
    onSuccess: () => {
      setError(null);
      setMessage(
        "Verification email sent. Check your inbox - if it doesn't arrive, call the clinic.",
      );
    },
    onError: (err) => {
      setMessage(null);
      if (err instanceof AppError) {
        setError(
          err.status === 429
            ? "Too many attempts. Please wait a few minutes and try again."
            : err.message,
        );
      } else {
        setError("We could not resend the verification email. Please try again.");
      }
    },
  });

  if (!data?.authenticated || !data.user || data.user.emailVerified) {
    return null;
  }

  return (
    <div className="border-b border-warning-border bg-warning-bg">
      <div className="container-clinic flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm text-warning">
        <div className="flex items-start gap-2">
          <MailWarning aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <p>
            Please verify your email address to unlock all account features.{" "}
            <Link href="/verify-email" className="font-semibold underline">
              Verification help
            </Link>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => resendMutation.mutate()}
            disabled={resendMutation.isPending}
            className="inline-flex min-h-9 items-center rounded-md border border-warning-border bg-bg-elevated px-3 text-xs font-semibold text-warning hover:bg-warning-bg disabled:opacity-60"
          >
            {resendMutation.isPending
              ? "Sending..."
              : "Resend verification email"}
          </button>
          {message ? (
            <span role="status" className="text-xs text-success">
              {message}
            </span>
          ) : null}
          {error ? (
            <span role="alert" className="inline-flex items-center gap-1 text-xs">
              <AlertCircle aria-hidden="true" className="size-3.5" />
              {error}{" "}
              <a href={phoneHref} className="font-semibold underline">
                Call {phone}
              </a>
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
