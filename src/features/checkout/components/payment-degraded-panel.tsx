import { AlertTriangle, Phone, RefreshCw } from "lucide-react";

import { Button } from "@/shared/components";

export interface PaymentDegradedPanelProps {
  phone: string;
  phoneHref: string;
  onRetry: () => void;
  isRetrying?: boolean;
}

/**
 * Graceful degradation for a payment gateway outage. Never claims the order
 * succeeded; makes clear the owner has not been charged.
 */
export function PaymentDegradedPanel({
  phone,
  phoneHref,
  onRetry,
  isRetrying = false,
}: PaymentDegradedPanelProps) {
  return (
    <section
      role="alert"
      aria-labelledby="payment-degraded-heading"
      className="space-y-3 rounded-lg border border-error-border bg-error-bg p-4 text-sm text-error"
    >
      <h2
        id="payment-degraded-heading"
        className="flex items-center gap-2 text-base font-semibold"
      >
        <AlertTriangle aria-hidden="true" className="size-4" />
        Secure payment is temporarily unavailable
      </h2>
      <p className="text-text-primary">
        We couldn&apos;t start secure payment just now. You have not been
        charged.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRetry}
          disabled={isRetrying}
          aria-busy={isRetrying}
        >
          <RefreshCw aria-hidden="true" />
          {isRetrying ? "Trying again..." : "Try payment again"}
        </Button>
        <a
          href={phoneHref}
          className="inline-flex min-h-9 items-center gap-1.5 font-semibold text-brand underline-offset-4 hover:underline"
        >
          <Phone aria-hidden="true" className="size-4" />
          Call {phone}
        </a>
      </div>
    </section>
  );
}
