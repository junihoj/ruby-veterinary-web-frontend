import { AutoRefillForm, type OwnerPetSummary } from "@/features/account";

import type { OrderSummary } from "../api/types";

const AUTO_REFILL_STATUSES = new Set(["paid", "fulfilling", "fulfilled"]);

export interface OrderAutoRefillSectionProps {
  order: OrderSummary;
  pets: readonly OwnerPetSummary[];
  phone: string;
  phoneHref: string;
}

/**
 * Auto-refill creation surface on paid order detail. Eligibility (physical,
 * non-prescription, stored payment method) stays enforced by the API; the
 * form maps those errors to plain language.
 */
export function OrderAutoRefillSection({
  order,
  pets,
  phone,
  phoneHref,
}: OrderAutoRefillSectionProps) {
  if (!AUTO_REFILL_STATUSES.has(order.status)) return null;

  const seen = new Set<string>();
  const items: Array<{ variantId: string; label: string }> = [];
  for (const item of order.items) {
    if (!item.variantId || seen.has(item.variantId)) continue;
    seen.add(item.variantId);
    items.push({ variantId: item.variantId, label: item.name });
  }
  if (items.length === 0) return null;

  return (
    <section aria-label="Auto-refill">
      <AutoRefillForm
        sourceOrderId={order.id}
        items={items}
        pets={pets}
        phone={phone}
        phoneHref={phoneHref}
      />
    </section>
  );
}
