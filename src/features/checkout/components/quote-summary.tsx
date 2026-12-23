import { formatMoney } from "@/shared/lib/format-money";

import type { Quote } from "../api/types";

export interface QuoteSummaryProps {
  quote: Quote;
}

export function QuoteSummary({ quote }: QuoteSummaryProps) {
  return (
    <dl className="space-y-2 text-sm">
      <div className="flex items-center justify-between gap-3">
        <dt className="text-text-secondary">Subtotal</dt>
        <dd className="font-medium text-text-primary">
          {formatMoney(quote.subtotal, quote.currency)}
        </dd>
      </div>
      <div className="flex items-center justify-between gap-3">
        <dt className="text-text-secondary">Tax</dt>
        <dd className="font-medium text-text-primary">
          {formatMoney(quote.taxTotal, quote.currency)}
        </dd>
      </div>
      <div className="flex items-center justify-between gap-3">
        <dt className="text-text-secondary">Shipping</dt>
        <dd className="font-medium text-text-primary">
          {formatMoney(quote.shippingTotal, quote.currency)}
        </dd>
      </div>
      <div className="flex items-baseline justify-between gap-3 border-t border-border-primary pt-2">
        <dt className="text-base font-semibold text-text-primary">Total</dt>
        <dd className="text-lg font-semibold text-text-primary">
          {formatMoney(quote.grandTotal, quote.currency)}
        </dd>
      </div>
    </dl>
  );
}
