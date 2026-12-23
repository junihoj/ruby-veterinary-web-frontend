import Link from "next/link";
import { AlertTriangle, CheckCircle2, Clock, CreditCard, Phone } from "lucide-react";

import { Button } from "@/shared/components";
import { formatClinicDateTime } from "@/shared/lib/format-date";
import { formatMoney } from "@/shared/lib/format-money";
import { safeHttpUrl } from "@/shared/lib/format";

import type { OrderSummary } from "../api/types";
import { RxStatusBadge } from "./order-status-badge";

const PAYMENT_LABELS: Record<string, string> = {
  pending: "Pending",
  captured: "Captured",
  failed: "Failed",
  refunded: "Refunded",
  partially_refunded: "Partially refunded",
};

function paymentStatusLabel(status: string | null | undefined): string {
  if (!status) return "Not available";
  return (
    PAYMENT_LABELS[status] ??
    status
      .split(/[_-]+/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ")
  );
}

function hasPositiveAmount(value: string | null | undefined): boolean {
  if (!value) return false;
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric > 0;
}

function prescriptionCopy(status: string | null): string {
  if (status === "queried") {
    return "Our vet has a question about this prescription. Please call the clinic so we can continue reviewing it.";
  }
  if (status === "rejected") {
    return "Our vet could not approve this prescription. Please call the clinic to discuss next steps. You have not been charged.";
  }
  if (status === "approved") {
    return "Your prescription has been approved. A payment link will appear here shortly.";
  }
  return "Prescription items are reviewed by our vet before payment. We'll email you when it's approved and a payment link is ready.";
}

export interface OrderPaymentPanelProps {
  order: OrderSummary;
  phone: string;
  phoneHref: string;
}

/**
 * Payment / prescription state panel. Hosted gateway only: the site never
 * renders card fields or a fake payment form.
 */
export function OrderPaymentPanel({
  order,
  phone,
  phoneHref,
}: OrderPaymentPanelProps) {
  const status = order.status;
  const payment = order.payment ?? null;

  if (status === "awaiting_prescription") {
    return (
      <section
        aria-labelledby="order-payment-heading"
        className="space-y-4 rounded-lg border border-warning-border bg-warning-bg p-5 text-warning"
      >
        <div className="flex items-start gap-3">
          <Clock aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="order-payment-heading"
                className="text-lg font-semibold"
              >
                Awaiting vet approval
              </h2>
              <RxStatusBadge
                hasRxLines={order.hasRxLines}
                prescriptionStatus={order.prescriptionStatus}
              />
            </div>
            <p className="text-sm leading-relaxed text-text-primary">
              {prescriptionCopy(order.prescriptionStatus)}
            </p>
            {order.prescriptionStatus ? (
              <p className="text-sm font-medium text-warning">
                Prescription status:{" "}
                {order.prescriptionStatus.charAt(0).toUpperCase() +
                  order.prescriptionStatus.slice(1)}
              </p>
            ) : null}
            <p className="text-sm">
              <a
                href={phoneHref}
                className="inline-flex min-h-9 items-center gap-1.5 font-semibold underline underline-offset-4"
              >
                <Phone aria-hidden="true" className="size-4" />
                Call {phone}
              </a>
            </p>
          </div>
        </div>
      </section>
    );
  }

  if (
    payment?.status === "failed" ||
    status === "cancelled" ||
    (status === "pending_payment" && payment?.failureReason)
  ) {
    const failed = payment?.status === "failed" || status !== "cancelled";
    return (
      <section
        aria-labelledby="order-payment-heading"
        className="space-y-3 rounded-lg border border-error-border bg-error-bg p-5 text-error"
      >
        <div className="flex items-start gap-3">
          <AlertTriangle aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
          <div className="space-y-2">
            <h2 id="order-payment-heading" className="text-lg font-semibold">
              {failed ? "Payment was not completed" : "Order cancelled"}
            </h2>
            <p className="text-sm text-text-primary">
              {failed
                ? "You have not been charged for this order."
                : "This order was cancelled and you have not been charged."}
            </p>
            {payment?.failureReason ? (
              <p className="text-sm text-text-primary">
                Reason: {payment.failureReason}
              </p>
            ) : payment?.failureCode ? (
              <p className="text-sm text-text-primary">
                Reason: {payment.failureCode}
              </p>
            ) : null}
            {hasPositiveAmount(order.refundedTotal) ? (
              <p className="text-sm text-text-primary">
                Refunded:{" "}
                {formatMoney(order.refundedTotal, order.currency)}
              </p>
            ) : null}
            <p className="text-sm">
              <a
                href={phoneHref}
                className="inline-flex min-h-9 items-center gap-1.5 font-semibold underline underline-offset-4"
              >
                <Phone aria-hidden="true" className="size-4" />
                Call {phone}
              </a>
            </p>
          </div>
        </div>
      </section>
    );
  }

  if (status === "refunded") {
    const refundAmount = hasPositiveAmount(order.refundedTotal)
      ? order.refundedTotal
      : payment?.refundedAmount;
    return (
      <section
        aria-labelledby="order-payment-heading"
        className="space-y-3 rounded-lg border border-border-primary bg-bg-secondary p-5"
      >
        <h2
          id="order-payment-heading"
          className="text-lg font-semibold text-text-primary"
        >
          Order refunded
        </h2>
        <p className="text-sm text-text-secondary">
          This order has been refunded.
          {hasPositiveAmount(refundAmount)
            ? ` Refunded amount: ${formatMoney(refundAmount, order.currency)}.`
            : ""}
        </p>
        <p className="text-sm text-text-secondary">
          Need help with the refund?{" "}
          <a
            href={phoneHref}
            className="font-semibold text-brand underline-offset-4 hover:underline"
          >
            Call {phone}
          </a>
        </p>
      </section>
    );
  }

  if (status === "pending_payment" || status === "awaiting_payment") {
    const paymentUrl = safeHttpUrl(order.paymentUrl);
    return (
      <section
        aria-labelledby="order-payment-heading"
        className="space-y-3 rounded-lg border border-warning-border bg-warning-bg p-5"
      >
        <h2
          id="order-payment-heading"
          className="flex items-center gap-2 text-lg font-semibold text-text-primary"
        >
          <CreditCard aria-hidden="true" className="size-5 text-warning" />
          {paymentUrl ? "Complete your payment" : "Payment link not ready yet"}
        </h2>
        {paymentUrl ? (
          <>
            <p className="text-sm text-text-secondary">
              Your order is reserved. Complete payment on our secure payment
              provider&apos;s page. Your card details never touch this site.
            </p>
            <Button asChild variant="primary">
              <a href={paymentUrl} rel="noopener noreferrer">
                Pay now
              </a>
            </Button>
            <p className="text-xs text-text-secondary">
              Payment reference:{" "}
              <span className="font-mono">
                {payment?.gatewayPaymentRef ?? "Not available"}
              </span>
            </p>
          </>
        ) : (
          <>
            <p className="text-sm text-text-secondary">
              We don&apos;t have a payment link ready for this order yet.
              Refresh this page in a moment, or call the clinic and we can help.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Button asChild variant="outline" size="sm">
                <Link href={`/orders/${order.id}`}>Refresh</Link>
              </Button>
              <a
                href={phoneHref}
                className="inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-brand underline-offset-4 hover:underline"
              >
                <Phone aria-hidden="true" className="size-4" />
                Call {phone}
              </a>
            </div>
          </>
        )}
      </section>
    );
  }

  // paid / fulfilling / fulfilled / partially refunded
  const amount = payment?.amount ?? order.grandTotal;
  const currency = payment?.currency ?? order.currency;
  const refunded = hasPositiveAmount(order.refundedTotal)
    ? order.refundedTotal
    : hasPositiveAmount(payment?.refundedAmount)
      ? payment?.refundedAmount
      : null;
  return (
    <section
      aria-labelledby="order-payment-heading"
      className="space-y-3 rounded-lg border border-success-border bg-success-bg p-5"
    >
      <div className="flex items-start gap-3">
        <CheckCircle2
          aria-hidden="true"
          className="mt-0.5 size-5 shrink-0 text-success"
        />
        <div className="space-y-2">
          <h2
            id="order-payment-heading"
            className="text-lg font-semibold text-text-primary"
          >
            Payment received
          </h2>
          <dl className="grid gap-1 text-sm text-text-primary sm:grid-cols-[auto_1fr] sm:gap-x-4">
            <dt className="text-text-secondary">Payment status</dt>
            <dd className="font-medium">
              {paymentStatusLabel(payment?.status ?? "captured")}
            </dd>
            <dt className="text-text-secondary">Amount</dt>
            <dd className="font-medium">{formatMoney(amount, currency)}</dd>
            {payment?.capturedAt ? (
              <>
                <dt className="text-text-secondary">Captured at</dt>
                <dd className="font-medium">
                  {formatClinicDateTime(payment.capturedAt)}
                </dd>
              </>
            ) : null}
            {refunded ? (
              <>
                <dt className="text-text-secondary">Refunded</dt>
                <dd className="font-medium">
                  {formatMoney(refunded, currency)}
                </dd>
              </>
            ) : null}
          </dl>
        </div>
      </div>
    </section>
  );
}
