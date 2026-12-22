"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  KeyRound,
  Mail,
  Phone,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { useId, useState, type ReactNode } from "react";

import {
  authQueryKey,
  requestPasswordReset,
  resendVerificationEmail,
} from "@/features/auth";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Card,
  CardContent,
  Checkbox,
  ConfirmDialog,
  Label,
} from "@/shared/components";
import { cn } from "@/shared/utils/cn";

import {
  requestAccountDeletion,
  requestDataExport,
} from "../api/client";
import { accountActionErrorMessage } from "./action-errors";

function Feedback({
  kind,
  children,
}: {
  kind: "success" | "error";
  children: ReactNode;
}) {
  return (
    <p
      role={kind === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2 rounded-md border p-3 text-sm",
        kind === "error"
          ? "border-error-border bg-error-bg text-error"
          : "border-success-border bg-success-bg text-success",
      )}
    >
      {kind === "error" ? (
        <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      ) : (
        <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      )}
      <span>{children}</span>
    </p>
  );
}

export interface SecurityPanelsProps {
  email: string;
  emailVerified: boolean;
  phone: string;
  phoneHref: string;
}

export function SecurityPanels({
  email,
  emailVerified,
  phone,
  phoneHref,
}: SecurityPanelsProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const acknowledgementId = useId();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);

  const resend = useMutation({
    mutationFn: resendVerificationEmail,
  });
  const reset = useMutation({
    mutationFn: () => requestPasswordReset({ email }),
  });
  const exportRequest = useMutation({
    mutationFn: requestDataExport,
  });
  const deletion = useMutation({
    mutationFn: requestAccountDeletion,
    onSuccess: () => {
      queryClient.setQueryData(authQueryKey, {
        authenticated: false,
        user: null,
      });
      queryClient.removeQueries({
        predicate: (query) => query.queryKey[0] !== "auth",
      });
      setDeleteOpen(false);
      router.replace("/account/deletion-requested");
      router.refresh();
    },
  });

  return (
    <div className="space-y-5">
      <Card>
        <CardContent className="space-y-4 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <Mail
              aria-hidden="true"
              className="mt-0.5 size-5 shrink-0 text-sage-600"
            />
            <div className="space-y-1">
              <h2 className="text-xl font-semibold text-text-primary">
                Email address
              </h2>
              <p className="break-all text-sm text-text-primary">{email}</p>
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant="outline"
                  className={
                    emailVerified
                      ? "border-success-border bg-success-bg text-success"
                      : "border-warning-border bg-warning-bg text-warning"
                  }
                >
                  {emailVerified ? "Email verified" : "Email not verified"}
                </Badge>
              </div>
            </div>
          </div>
          {!emailVerified ? (
            <div className="space-y-3">
              <p className="text-sm text-text-secondary">
                Verify your email address to keep your account secure and
                receive verification and order messages.
              </p>
              <Button
                type="button"
                variant="primary"
                onClick={() => resend.mutate()}
                disabled={resend.isPending}
                aria-busy={resend.isPending}
              >
                {resend.isPending
                  ? "Sending verification email..."
                  : "Resend verification email"}
              </Button>
              {resend.isSuccess ? (
                <Feedback kind="success">
                  Verification email requested. Check your inbox - if it
                  doesn&apos;t arrive, call {phone}.
                </Feedback>
              ) : null}
              {resend.isError ? (
                <Feedback kind="error">
                  {accountActionErrorMessage(
                    resend.error,
                    phone,
                    "We could not resend the verification email. Please try again.",
                  )}
                </Feedback>
              ) : null}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <KeyRound
              aria-hidden="true"
              className="mt-0.5 size-5 shrink-0 text-sage-600"
            />
            <div className="space-y-1">
              <h2 className="text-xl font-semibold text-text-primary">
                Password
              </h2>
              <p className="text-sm text-text-secondary">
                Send a password reset link to your account email. Changing your
                password signs out existing sessions.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => reset.mutate()}
            disabled={reset.isPending}
            aria-busy={reset.isPending}
          >
            {reset.isPending
              ? "Sending reset link..."
              : "Send password reset email"}
          </Button>
          {reset.isSuccess ? (
            <Feedback kind="success">
              If an account exists for {email}, a password reset email is on its
              way. The link expires after a short time.
            </Feedback>
          ) : null}
          {reset.isError ? (
            <Feedback kind="error">
              {accountActionErrorMessage(
                reset.error,
                phone,
                "We could not send the reset email. Please try again.",
              )}
            </Feedback>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <Download
              aria-hidden="true"
              className="mt-0.5 size-5 shrink-0 text-sage-600"
            />
            <div className="space-y-1">
              <h2 className="text-xl font-semibold text-text-primary">
                Your data
              </h2>
              <p className="text-sm text-text-secondary">
                Request a copy of the personal information linked to your
                account. We prepare the archive asynchronously and email you a
                time-limited download link when it is ready.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => exportRequest.mutate()}
            disabled={exportRequest.isPending}
            aria-busy={exportRequest.isPending}
          >
            {exportRequest.isPending
              ? "Requesting export..."
              : "Request data export"}
          </Button>
          {exportRequest.isSuccess ? (
            <Feedback kind="success">
              Export requested. We&apos;ll email a download link to {email} when
              your export is ready. If it doesn&apos;t arrive, call {phone}.
            </Feedback>
          ) : null}
          {exportRequest.isError ? (
            <Feedback kind="error">
              {accountActionErrorMessage(
                exportRequest.error,
                phone,
                "We could not request your export. Please try again.",
              )}
            </Feedback>
          ) : null}
        </CardContent>
      </Card>

      <Card className="border-error-border">
        <CardContent className="space-y-4 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <Trash2
              aria-hidden="true"
              className="mt-0.5 size-5 shrink-0 text-error"
            />
            <div className="space-y-1">
              <h2 className="text-xl font-semibold text-text-primary">
                Delete account
              </h2>
              <p className="text-sm text-text-secondary">
                Request deletion of your account. This disables the account
                immediately and signs you out on all devices. Clinical and
                legal records may be retained where law requires.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            className="border-error-border text-error hover:bg-error-bg"
            onClick={() => {
              deletion.reset();
              setAcknowledged(false);
              setDeleteOpen(true);
            }}
          >
            Request account deletion
          </Button>
          {deletion.isError && !deleteOpen ? (
            <Feedback kind="error">
              {accountActionErrorMessage(
                deletion.error,
                phone,
                "We could not submit your deletion request. Please try again.",
              )}
            </Feedback>
          ) : null}
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border-primary bg-bg-warm p-4 text-sm text-text-secondary">
        <ShieldAlert aria-hidden="true" className="size-4 shrink-0" />
        <span>
          Need to update your name or phone? For your security, contact the
          clinic on{" "}
          <a
            href={phoneHref}
            className="inline-flex items-center gap-1 font-semibold text-brand underline-offset-4 hover:underline"
          >
            <Phone aria-hidden="true" className="size-4" />
            {phone}
          </a>
          .
        </span>
      </div>

      <ConfirmDialog
        open={deleteOpen}

        onOpenChange={(open) => {
          setDeleteOpen(open);
          if (!open) setAcknowledged(false);
        }}
        title="Request account deletion?"
        description="This action disables your account immediately and cannot be undone online."
        confirmLabel="Request account deletion"
        pendingLabel="Submitting request..."
        cancelLabel="Keep my account"
        destructive
        disabled={!acknowledged}
        isPending={deletion.isPending}
        onConfirm={() => deletion.mutate()}
      >
        <ul className="list-disc space-y-1 pl-5 text-text-secondary">
          <li>You will be signed out on all devices immediately.</li>
          <li>
            You will no longer be able to sign in or manage orders,
            subscriptions or pets online.
          </li>
          <li>
            Clinical and legal records may be retained where law requires.
          </li>
        </ul>
        <div className="flex items-start gap-3 rounded-md border border-warning-border bg-warning-bg p-3">
          <Checkbox
            id={acknowledgementId}
            checked={acknowledged}
            onCheckedChange={(checked) => setAcknowledged(checked === true)}
          />
          <Label
            htmlFor={acknowledgementId}
            className="text-sm font-normal leading-snug text-text-primary"
          >
            I understand my account will be disabled immediately and I will be
            signed out on all devices.
          </Label>
        </div>
        {deletion.isError ? (
          <Alert variant="destructive" role="alert">
            <AlertCircle aria-hidden="true" />
            <AlertTitle>Deletion request not submitted</AlertTitle>
            <AlertDescription>
              <p>{accountActionErrorMessage(deletion.error, phone)}</p>
            </AlertDescription>
          </Alert>
        ) : null}
      </ConfirmDialog>
    </div>
  );
}
