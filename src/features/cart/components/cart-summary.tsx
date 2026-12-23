import Link from "next/link";

import { Button } from "@/shared/components";
import { formatMoney } from "@/shared/lib/format-money";

export interface CartSummaryProps {
  itemCount: number;
  subtotal: string;
  currency: string;
  compact?: boolean;
  /** Optional navigation hook (e.g. close the drawer on link click). */
  onNavigate?: () => void;
}

export function CartSummary({
  itemCount,
  subtotal,
  currency,
  compact = false,
  onNavigate,
}: CartSummaryProps) {
  return (
    <div className="space-y-3">
      <dl className="space-y-2 text-sm">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-text-secondary">
            {itemCount} {itemCount === 1 ? "item" : "items"}
          </dt>
          <dd className="text-text-secondary">Subtotal</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-base font-semibold text-text-primary">Subtotal</dt>
          <dd className="text-lg font-semibold text-text-primary">
            {formatMoney(subtotal, currency)}
          </dd>
        </div>
      </dl>
      <p className="text-xs text-text-secondary">
        Taxes and shipping are calculated at checkout.
      </p>
      {!compact ? (
        <Button asChild variant="primary" className="w-full">
          <Link href="/checkout" onClick={onNavigate}>
            Continue to checkout
          </Link>
        </Button>
      ) : null}
    </div>
  );
}
