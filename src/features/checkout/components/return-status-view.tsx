"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { RefreshCw } from "lucide-react";

import { Button, StatePanel } from "@/shared/components";
import { formatMoney } from "@/shared/lib/format-money";

import { useReturnPolling } from "../hooks/use-return-polling";

export interface ReturnStatusViewProps {
  phone: string;
  phoneHref: string;
  /** Optional pre-parsed reference; falls back to `reference ?? trxref`. */
  reference?: string | null;
  timeoutMs?: number;
  pollMs?: number;
}

function PhoneHelp({ phone, phoneHref }: { phone: string; phoneHref: string }) {
  return (
    <p className="text-sm text-text-secondary">
      Need help now?{" "}
      <a
        href={phoneHref}
        className="font-semibold text-brand underline-offset-4 hover:underline"
      >
        Call {phone}
      </a>
    </p>
  );
}

/**
 * Hosted-payment return page. Never fabricates success from the query string:
 * it resolves the reference against the owner's orders and polls the API.
 */
export function ReturnStatusView({
  phone,
  phoneHref,
  reference: referenceProp,
  timeoutMs,
  pollMs,
}: ReturnStatusViewProps) {
  const searchParams = useSearchParams();
  const rawReference =
    referenceProp ??
    searchParams?.get("reference") ??
    searchParams?.get("trxref") ??
    null;
  const reference = rawReference?.trim() || null;
  const { status, order, isChecking, checkAgain } = useReturnPolling(
    reference,
    {
      ...(timeoutMs !== undefined ? { timeoutMs } : {}),
      ...(pollMs !== undefined ? { pollMs } : {}),
    },
  );

  if (status === "missing") {
    return (
      <StatePanel
        title="We couldn't match this return link to an order"
        description="This return link is missing a payment reference, or the reference is no longer valid. You can check your orders or browse the store."
        phone={phone}
        phoneHref={phoneHref}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button asChild variant="primary">
              <Link href="/orders">View orders</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/store">Browse the store</Link>
            </Button>
          </div>
        }
      />
    );
  }

  if (status === "success" && order) {
    return (
      <StatePanel
        title="Payment received"
        description={`Your payment of ${formatMoney(order.grandTotal, order.currency)} was received. Order ${order.id} is confirmed.`}
        phone={phone}
        phoneHref={phoneHref}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button asChild variant="primary">
              <Link href={`/orders/${order.id}`}>View order details</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/orders">View all orders</Link>
            </Button>
          </div>
        }
      />
    );
  }

  if (status === "failed" && order) {
    return (
      <StatePanel
        title="Payment was not completed"
        description="You have not been charged. You can review the order, try again, or return to the store."
        phone={phone}
        phoneHref={phoneHref}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button asChild variant="primary">
              <Link href={`/orders/${order.id}`}>View order</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/store">Back to the store</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/cart">View cart</Link>
            </Button>
          </div>
        }
      />
    );
  }

  if (status === "rx" && order) {
    return (
      <StatePanel
        title="Order received - awaiting vet approval"
        description="Prescription items are reviewed by our vet before payment. We'll email you when it's approved and a payment link is ready."
        phone={phone}
        phoneHref={phoneHref}
        action={
          <Button asChild variant="primary">
            <Link href={`/orders/${order.id}`}>View order details</Link>
          </Button>
        }
      />
    );
  }

  if (status === "timeout") {
    return (
      <StatePanel
        title="We haven't received payment confirmation yet"
        description="If you completed payment, your order will update shortly. You can check your orders or come back to this page in a moment."
        phone={phone}
        phoneHref={phoneHref}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button
              type="button"
              variant="primary"
              onClick={checkAgain}
              disabled={isChecking}
              aria-busy={isChecking}
              aria-label="Check again"
            >
              <RefreshCw aria-hidden="true" />
              {isChecking ? "Checking..." : "Check again"}
            </Button>
            <Button asChild variant="outline">
              <Link href="/orders">View orders</Link>
            </Button>
            {order ? (
              <Button asChild variant="outline">
                <Link href={`/orders/${order.id}`}>View order</Link>
              </Button>
            ) : null}
          </div>
        }
      />
    );
  }

  // searching / confirming
  return (
    <section
      aria-labelledby="return-confirming-heading"
      aria-busy="true"
      className="mx-auto flex max-w-xl flex-col items-center gap-3 rounded-lg border border-border-primary bg-bg-elevated px-6 py-10 text-center shadow-sm"
    >
      <h2
        id="return-confirming-heading"
        className="text-2xl font-semibold text-text-primary"
      >
        Confirming your payment
      </h2>
      <p className="text-base text-text-secondary">
        {order
          ? `We're waiting for the payment provider to confirm order ${order.id}. This page will update automatically.`
          : "We're checking your payment with the provider. This page will update automatically."}
      </p>
      <PhoneHelp phone={phone} phoneHref={phoneHref} />
    </section>
  );
}
