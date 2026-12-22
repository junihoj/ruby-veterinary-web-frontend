"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  PauseCircle,
  Phone,
  PlayCircle,
  XCircle,
} from "lucide-react";
import { useState } from "react";

import {
  Button,
  Card,
  CardContent,
  ConfirmDialog,
  Label,
  StatePanel,
  Textarea,
} from "@/shared/components";
import { formatClinicDate } from "@/shared/lib/format-date";
import { cn } from "@/shared/utils/cn";

import { updateSubscription } from "../api/client";
import type { SubscriptionUpdateInput } from "../api/schemas";
import type { OwnerPetSummary, Subscription } from "../api/types";
import { accountActionErrorMessage } from "./action-errors";

function statusLabel(status: string): string {
  if (status === "active") return "Active";
  if (status === "paused") return "Paused";
  if (status === "cancelled") return "Cancelled";
  return status;
}

function statusTone(status: string): string {
  if (status === "active") {
    return "border-success-border bg-success-bg text-success";
  }
  if (status === "paused") {
    return "border-warning-border bg-warning-bg text-warning";
  }
  return "border-border-primary bg-bg-secondary text-text-secondary";
}

function StatusIcon({ status }: { status: string }) {
  if (status === "active") {
    return <CheckCircle2 aria-hidden="true" className="size-3.5" />;
  }
  if (status === "paused") {
    return <PauseCircle aria-hidden="true" className="size-3.5" />;
  }
  return <XCircle aria-hidden="true" className="size-3.5" />;
}

function frequencyLabel(frequency: string): string {
  if (frequency === "monthly") return "Every month";
  if (frequency === "quarterly") return "Every 3 months";
  return frequency
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export interface SubscriptionManagerProps {
  subscriptions: readonly Subscription[];
  pets: readonly OwnerPetSummary[];
  phone: string;
  phoneHref: string;
}

export function SubscriptionManager({
  subscriptions,
  pets,
  phone,
  phoneHref,
}: SubscriptionManagerProps) {
  const router = useRouter();
  const [feedback, setFeedback] = useState<{
    kind: "success" | "error";
    message: string;
  } | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Subscription | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  const petNames = new Map<string, string>();
  for (const pet of pets) {
    petNames.set(pet.id, pet.name);
    petNames.set(pet.id.replace(/^pet_/, ""), pet.name);
  }

  const mutation = useMutation({
    mutationFn: (variables: {
      id: string;
      input: SubscriptionUpdateInput;
    }) => updateSubscription(variables.id, variables.input),
    onSuccess: (updated) => {
      const message =
        updated.status === "paused"
          ? "Subscription paused."
          : updated.status === "active"
            ? "Subscription resumed."
            : "Subscription cancelled.";
      setFeedback({ kind: "success", message });
      setCancelTarget(null);
      setCancelReason("");
      router.refresh();
    },
    onError: (error) => {
      setFeedback({
        kind: "error",
        message: accountActionErrorMessage(error, phone),
      });
    },
  });

  if (subscriptions.length === 0) {
    return (
      <StatePanel
        title="No subscriptions yet"
        description="Recurring preventatives and therapeutic diets will appear here after you start one from the clinic store."
        phone={phone}
        phoneHref={phoneHref}
        action={
          <Button asChild variant="primary">
            <Link href="/contact">Contact the clinic</Link>
          </Button>
        }
      />
    );
  }

  const pendingId = mutation.isPending ? mutation.variables?.id : null;

  return (
    <div className="space-y-4">
      {feedback ? (
        <p
          role={feedback.kind === "error" ? "alert" : "status"}
          className={cn(
            "rounded-md border p-3 text-sm",
            feedback.kind === "error"
              ? "border-error-border bg-error-bg text-error"
              : "border-success-border bg-success-bg text-success",
          )}
        >
          {feedback.message}
        </p>
      ) : null}

      <ul className="space-y-4">
        {subscriptions.map((subscription) => {
          const isPending = pendingId === subscription.id;
          const petName = subscription.petId
            ? petNames.get(subscription.petId)
            : null;
          return (
            <li key={subscription.id}>
              <Card>
                <CardContent className="space-y-4 p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <h2 className="text-xl font-semibold tracking-tight text-text-primary">
                        {subscription.productName}
                      </h2>
                      <p className="text-sm text-text-secondary">
                        {subscription.variantName}
                        {petName ? ` · for ${petName}` : ""}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
                        statusTone(subscription.status),
                      )}
                    >
                      <StatusIcon status={subscription.status} />
                      {statusLabel(subscription.status)}
                    </span>
                  </div>

                  <dl className="grid gap-3 text-sm sm:grid-cols-3">
                    <div>
                      <dt className="text-xs text-text-secondary">Frequency</dt>
                      <dd className="font-medium text-text-primary">
                        {frequencyLabel(subscription.frequency)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-text-secondary">
                        {subscription.status === "active"
                          ? "Next order"
                          : subscription.status === "paused"
                            ? "Next charge"
                            : "Cancelled"}
                      </dt>
                      <dd className="font-medium text-text-primary">
                        {subscription.status === "active"
                          ? formatClinicDate(subscription.nextOrderAt)
                          : subscription.status === "paused"
                            ? "On hold"
                            : subscription.cancelledAt
                              ? formatClinicDate(subscription.cancelledAt)
                              : "Cancelled"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-text-secondary">
                        Payment method
                      </dt>
                      <dd className="font-medium text-text-primary">
                        {subscription.hasAuthorization
                          ? "Stored for renewal"
                          : "Not on file"}
                      </dd>
                    </div>
                  </dl>

                  {subscription.lastFailureReason ||
                  subscription.renewalAttempts > 0 ||
                  subscription.nextRetryAt ? (
                    <div className="flex items-start gap-2 rounded-md border border-warning-border bg-warning-bg p-3 text-sm text-warning">
                      <AlertTriangle
                        aria-hidden="true"
                        className="mt-0.5 size-4 shrink-0"
                      />
                      <div className="space-y-0.5">
                        <p className="font-medium">
                          The last renewal could not be completed.
                        </p>
                        {subscription.nextRetryAt ? (
                          <p>
                            We&apos;ll try again on{" "}
                            {formatClinicDate(subscription.nextRetryAt)}.
                          </p>
                        ) : null}
                        <p>
                          Please check your payment details or call{" "}
                          <a href={phoneHref} className="font-semibold underline">
                            {phone}
                          </a>
                          .
                        </p>
                      </div>
                    </div>
                  ) : null}

                  {!subscription.hasAuthorization ? (
                    <p className="flex items-start gap-2 text-sm text-text-secondary">
                      <Clock aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                      This subscription does not have a stored payment method.
                      Resuming or renewing requires one; call the clinic to set
                      it up.
                    </p>
                  ) : null}

                  {subscription.status === "cancelled" &&
                  subscription.cancelReason ? (
                    <p className="text-sm text-text-secondary">
                      Cancellation note: {subscription.cancelReason}
                    </p>
                  ) : null}

                  {subscription.status !== "cancelled" ? (
                    <div className="flex flex-wrap items-center gap-2 border-t border-border-primary pt-4">
                      {subscription.status === "active" ? (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() =>
                            mutation.mutate({
                              id: subscription.id,
                              input: { status: "paused" },
                            })
                          }
                          disabled={isPending}
                          aria-busy={isPending}
                        >
                          <PauseCircle aria-hidden="true" />
                          Pause
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() =>
                            mutation.mutate({
                              id: subscription.id,
                              input: { status: "active" },
                            })
                          }
                          disabled={isPending || !subscription.hasAuthorization}
                          aria-busy={isPending}
                        >
                          <PlayCircle aria-hidden="true" />
                          Resume
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        className="border-error-border text-error hover:bg-error-bg"
                        onClick={() => {
                          setFeedback(null);
                          setCancelReason("");
                          setCancelTarget(subscription);
                        }}
                        disabled={isPending}
                      >
                        Cancel subscription
                      </Button>
                      <a
                        href={phoneHref}
                        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-brand underline-offset-4 hover:underline"
                      >
                        <Phone aria-hidden="true" className="size-4" />
                        Call about this
                      </a>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            </li>
          );
        })}
      </ul>

      <ConfirmDialog
        open={cancelTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setCancelTarget(null);
            setCancelReason("");
          }
        }}
        title={
          cancelTarget
            ? `Cancel ${cancelTarget.productName} subscription?`
            : "Cancel subscription?"
        }
        description="This stops future orders on this schedule. Existing orders are not affected."
        confirmLabel="Cancel subscription"
        pendingLabel="Cancelling..."
        cancelLabel="Keep subscription"
        destructive
        isPending={mutation.isPending}
        onConfirm={() => {
          if (!cancelTarget) return;
          mutation.mutate({
            id: cancelTarget.id,
            input: {
              status: "cancelled",
              ...(cancelReason.trim()
                ? { cancelReason: cancelReason.trim() }
                : {}),
            },
          });
        }}
      >
        <p className="text-text-secondary">
          If this subscription includes prescription items, starting again may
          require veterinary approval. You can call the clinic if you need help
          changing the schedule.
        </p>
        <div className="space-y-1.5">
          <Label htmlFor="cancel-subscription-reason">
            Reason (optional)
          </Label>
          <Textarea
            id="cancel-subscription-reason"
            rows={3}
            maxLength={500}
            value={cancelReason}
            onChange={(event) => setCancelReason(event.target.value)}
            placeholder="Tell us why you're cancelling (optional)."
          />
        </div>
        {mutation.isError && feedback ? (
          <p
            role="alert"
            className="rounded-md border border-error-border bg-error-bg p-3 text-error"
          >
            {feedback.message}
          </p>
        ) : null}
      </ConfirmDialog>
    </div>
  );
}
