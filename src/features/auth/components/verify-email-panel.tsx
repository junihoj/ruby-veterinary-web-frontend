"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MailCheck,
  Phone,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { AppError } from "@/shared/api/errors";
import { Alert, AlertDescription, AlertTitle, Button, Card, CardContent } from "@/shared/components";

import { resendVerificationEmail, verifyEmailToken } from "../api/client";
import { authQueryKey, useAuthSession } from "../hooks/use-auth-session";
import { authErrorMessage } from "./form-errors";

export interface VerifyEmailPanelProps {
  phone: string;
  phoneHref: string;
}

type VerifyStatus = "idle" | "verifying" | "verified" | "invalid";

export function VerifyEmailPanel({ phone, phoneHref }: VerifyEmailPanelProps) {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const queryClient = useQueryClient();
  const { data: session } = useAuthSession();
  const started = useRef(false);
  const [status, setStatus] = useState<VerifyStatus>(
    token ? "verifying" : "idle",
  );
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    verifyEmailToken(token)
      .then(async () => {
        setStatus("verified");
        await queryClient.invalidateQueries({ queryKey: authQueryKey });
      })
      .catch(() => {
        setStatus("invalid");
      });
  }, [token, queryClient]);

  const resendMutation = useMutation({
    mutationFn: resendVerificationEmail,
    onSuccess: () => {
      setResendError(null);
      setResendMessage(
        `Verification email sent. Check your inbox. If it doesn't arrive, call ${phone}.`,
      );
    },
    onError: (error) => {
      setResendMessage(null);
      if (error instanceof AppError && error.status === 401) {
        setResendError("Please sign in again to resend your verification email.");
        return;
      }
      setResendError(authErrorMessage(error, phone));
    },
  });

  const user = session?.authenticated ? session.user : null;
  const resendButton = user && !user.emailVerified && status !== "verifying" ? (
    <Button
      type="button"
      variant="primary"
      onClick={() => resendMutation.mutate()}
      disabled={resendMutation.isPending}
      aria-busy={resendMutation.isPending}
    >
      {resendMutation.isPending
        ? "Sending verification email..."
        : "Resend verification email"}
    </Button>
  ) : null;

  return (
    <Card>
      <CardContent className="space-y-5 p-6 text-center sm:p-8">
        {status === "verifying" ? (
          <>
            <Loader2
              aria-hidden="true"
              className="mx-auto size-10 animate-spin text-sage-600"
            />
            <h1 className="text-2xl font-semibold text-text-primary">
              Verifying your email
            </h1>
            <p role="status" className="text-sm text-text-secondary">
              Please wait while we confirm your verification link.
            </p>
          </>
        ) : null}

        {status === "verified" ? (
          <>
            <CheckCircle2
              aria-hidden="true"
              className="mx-auto size-10 text-success"
            />
            <h1 className="text-2xl font-semibold text-text-primary">
              Email verified
            </h1>
            <p role="status" className="text-sm text-text-secondary">
              Thanks - your email address is now verified. You can continue to
              your account.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Button asChild variant="primary">
                <Link
                  href={
                    !user
                      ? "/login"
                      : user.kind === "staff"
                        ? "/staff"
                        : "/account"
                  }
                >
                  {user ? "Continue to your account" : "Sign in"}
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/">Back to clinic site</Link>
              </Button>
            </div>
          </>
        ) : null}

        {status === "invalid" ? (
          <>
            <AlertCircle
              aria-hidden="true"
              className="mx-auto size-10 text-error"
            />
            <h1 className="text-2xl font-semibold text-text-primary">
              This verification link is invalid or expired
            </h1>
            <p className="text-sm text-text-secondary">
              Verification links can only be used once and expire after a
              while. Sign in to request a fresh link, or call us for help.
            </p>
            {resendButton}
            {!user ? (
              <Button asChild variant="primary">
                <Link href="/login">Sign in to resend</Link>
              </Button>
            ) : null}
          </>
        ) : null}

        {status === "idle" ? (
          <>
            <MailCheck
              aria-hidden="true"
              className="mx-auto size-10 text-sage-600"
            />
            <h1 className="text-2xl font-semibold text-text-primary">
              Verify your email address
            </h1>
            <p className="text-sm text-text-secondary">
              Open the verification link we emailed you. If your link expired
              or did not arrive, you can request another one below.
            </p>
            {user?.emailVerified ? (
              <p role="status" className="text-sm font-medium text-success">
                Your email address is already verified.
              </p>
            ) : resendButton}
            {!user ? (
              <Button asChild variant="secondary">
                <Link href="/login">Sign in</Link>
              </Button>
            ) : null}
          </>
        ) : null}

        {resendMessage ? (
          <p
            role="status"
            className="rounded-md border border-success-border bg-success-bg p-3 text-sm text-success"
          >
            {resendMessage}
          </p>
        ) : null}
        {resendError ? (
          <Alert variant="destructive" role="alert">
            <AlertCircle aria-hidden="true" />
            <AlertTitle>Could not resend verification email</AlertTitle>
            <AlertDescription>
              <p>{resendError}</p>
            </AlertDescription>
          </Alert>
        ) : null}

        <p className="border-t border-border-primary pt-4 text-sm text-text-secondary">
          Need help?{" "}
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
