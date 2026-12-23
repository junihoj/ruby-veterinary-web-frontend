"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { CheckCircle2, RefreshCcw } from "lucide-react";
import { useState } from "react";

import { AppError, ERROR_CODES } from "@/shared/api/errors";
import {
  Button,
  Card,
  CardContent,
  Checkbox,
  Label,
  RadioGroup,
  RadioGroupItem,
} from "@/shared/components";
import { queryKeys } from "@/shared/config/query-keys";
import { cn } from "@/shared/utils/cn";

import { createSubscription } from "../api/client";
import type { OwnerPetSummary } from "../api/types";

export interface AutoRefillFormItem {
  variantId: string;
  /** Human-readable product + variant label. */
  label: string;
}

export interface AutoRefillFormProps {
  sourceOrderId: string;
  items: readonly AutoRefillFormItem[];
  pets: readonly OwnerPetSummary[];
  phone: string;
  phoneHref: string;
}

interface FormFeedback {
  kind: "success" | "error";
  message: string;
  verifyEmail?: boolean;
}

function mapAutoRefillError(error: unknown, phone: string): FormFeedback {
  if (!(error instanceof AppError)) {
    return {
      kind: "error",
      message: `We could not start auto-refill. Please try again or call ${phone}.`,
    };
  }
  if (
    error.code === "SUBSCRIPTION_NOT_AVAILABLE" ||
    error.code === "SUBSCRIPTION_NOT_ALLOWED_FOR_RX"
  ) {
    return {
      kind: "error",
      message:
        "This item isn't eligible for auto-refill. Auto-refill is available for physical, non-prescription items only.",
    };
  }
  if (error.code === "PAYMENT_METHOD_REQUIRED") {
    return {
      kind: "error",
      message: `Pay for this order by card first to enable auto-refill. If you need help, call ${phone}.`,
    };
  }
  if (error.code === "EMAIL_VERIFICATION_REQUIRED") {
    return {
      kind: "error",
      message:
        "Verify your email address before starting auto-refill.",
      verifyEmail: true,
    };
  }
  if (error.status === 401) {
    return {
      kind: "error",
      message: "Your session has ended. Please sign in again.",
    };
  }
  if (error.status === 429 || error.code === ERROR_CODES.RATE_LIMITED) {
    return {
      kind: "error",
      message: "Too many requests. Please wait a moment and try again.",
    };
  }
  if (error.status >= 500) {
    return {
      kind: "error",
      message: `${error.message} If you need help now, call ${phone}.`,
    };
  }
  return { kind: "error", message: error.message };
}

/**
 * Start an auto-refill subscription from a paid order. Only variants the
 * caller passes as eligible are offered; the API stays the authority on
 * eligibility, stored payment method and email verification.
 */
export function AutoRefillForm({
  sourceOrderId,
  items,
  pets,
  phone,
  phoneHref,
}: AutoRefillFormProps) {
  const queryClient = useQueryClient();
  const [variantId, setVariantId] = useState(items[0]?.variantId ?? "");
  const [frequency, setFrequency] = useState<"monthly" | "quarterly">(
    "monthly",
  );
  const [petId, setPetId] = useState("none");
  const [consent, setConsent] = useState(false);
  const [feedback, setFeedback] = useState<FormFeedback | null>(null);
  const selectedVariantId = items.some((item) => item.variantId === variantId)
    ? variantId
    : (items[0]?.variantId ?? "");

  const mutation = useMutation({
    mutationFn: () =>
      createSubscription({
        variantId: selectedVariantId,
        frequency,
        ...(petId !== "none" ? { petId } : {}),
        sourceOrderId,
        consent: true,
      }),
    onSuccess: async () => {
      setFeedback({
        kind: "success",
        message:
          "Auto-refill started. We'll schedule the next order and let you know before it ships.",
      });
      setConsent(false);
      await queryClient.invalidateQueries({
        queryKey: queryKeys.account.subscriptions,
      });
    },
    onError: (error) => {
      setFeedback(mapAutoRefillError(error, phone));
    },
  });

  if (items.length === 0) return null;

  return (
    <Card>
      <CardContent className="space-y-5 p-5 sm:p-6">
        <div className="space-y-1">
          <h2 className="flex items-center gap-2 text-xl font-semibold text-text-primary">
            <RefreshCcw aria-hidden="true" className="size-5 text-sage-600" />
            Set up auto-refill
          </h2>
          <p className="text-sm text-text-secondary">
            Have this item delivered on a regular schedule. You can pause or
            cancel anytime from your subscriptions.
          </p>
        </div>

        <form
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (!consent || mutation.isPending) return;
            setFeedback(null);
            mutation.mutate();
          }}
        >
          {items.length > 1 ? (
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-text-primary">
                Item
              </legend>
              <RadioGroup
                value={selectedVariantId}
                onValueChange={setVariantId}
                aria-label="Item to refill"
              >
                {items.map((item, index) => {
                  const id = `auto-refill-item-${index}`;
                  return (
                    <div key={item.variantId} className="flex items-center gap-2">
                      <RadioGroupItem id={id} value={item.variantId} />
                      <Label htmlFor={id}>{item.label}</Label>
                    </div>
                  );
                })}
              </RadioGroup>
            </fieldset>
          ) : null}

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-text-primary">
              How often?
            </legend>
            <RadioGroup
              value={frequency}
              onValueChange={(value) =>
                setFrequency(value === "quarterly" ? "quarterly" : "monthly")
              }
              aria-label="Refill frequency"
              className="sm:grid-cols-2"
            >
              <div className="flex items-center gap-2">
                <RadioGroupItem id="auto-refill-monthly" value="monthly" />
                <Label htmlFor="auto-refill-monthly">Every month</Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem id="auto-refill-quarterly" value="quarterly" />
                <Label htmlFor="auto-refill-quarterly">Every 3 months</Label>
              </div>
            </RadioGroup>
          </fieldset>

          {pets.length > 0 ? (
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-text-primary">
                Pet (optional)
              </legend>
              <RadioGroup
                value={petId}
                onValueChange={setPetId}
                aria-label="Pet for auto-refill"
              >
                <div className="flex items-center gap-2">
                  <RadioGroupItem id="auto-refill-pet-none" value="none" />
                  <Label htmlFor="auto-refill-pet-none">
                    No pet selected
                  </Label>
                </div>
                {pets.map((pet) => {
                  const id = `auto-refill-pet-${pet.id}`;
                  return (
                    <div key={pet.id} className="flex items-center gap-2">
                      <RadioGroupItem id={id} value={pet.id} />
                      <Label htmlFor={id}>{pet.name}</Label>
                    </div>
                  );
                })}
              </RadioGroup>
            </fieldset>
          ) : null}

          <div className="flex items-start gap-2.5">
            <Checkbox
              id="auto-refill-consent"
              checked={consent}
              onCheckedChange={(checked) => setConsent(checked === true)}
              aria-describedby="auto-refill-consent-hint"
            />
            <div className="space-y-0.5">
              <Label htmlFor="auto-refill-consent">
                Yes, I agree to recurring auto-refill orders
              </Label>
              <p
                id="auto-refill-consent-hint"
                className="text-xs text-text-secondary"
              >
                We&apos;ll charge the payment method stored from this order each
                cycle. You can pause or cancel before the next order.
              </p>
            </div>
          </div>

          {feedback ? (
            <div
              role={feedback.kind === "error" ? "alert" : "status"}
              className={cn(
                "space-y-2 rounded-md border p-3 text-sm",
                feedback.kind === "error"
                  ? "border-error-border bg-error-bg text-error"
                  : "border-success-border bg-success-bg text-success",
              )}
            >
              <p className="flex items-start gap-2">
                {feedback.kind === "success" ? (
                  <CheckCircle2
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0"
                  />
                ) : null}
                <span>{feedback.message}</span>
              </p>
              {feedback.kind === "success" ? (
                <Link
                  href="/account/subscriptions"
                  className="inline-flex min-h-9 items-center font-semibold underline underline-offset-4"
                >
                  View subscriptions
                </Link>
              ) : null}
              {feedback.verifyEmail ? (
                <Link
                  href="/verify-email"
                  className="inline-flex min-h-9 items-center font-semibold underline underline-offset-4"
                >
                  Verify email address
                </Link>
              ) : null}
              {feedback.kind === "error" && !feedback.verifyEmail ? (
                <a
                  href={phoneHref}
                  className="inline-flex min-h-9 items-center font-semibold underline underline-offset-4"
                >
                  Call {phone}
                </a>
              ) : null}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="submit"
              variant="primary"
              disabled={!consent || mutation.isPending || !selectedVariantId}
              aria-busy={mutation.isPending}
            >
              {mutation.isPending ? "Starting auto-refill..." : "Start auto-refill"}
            </Button>
            <p className="text-xs text-text-secondary">
              Eligible physical, non-prescription items only.
            </p>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
