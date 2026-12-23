import { Package, PawPrint } from "lucide-react";

import type { OwnerPetSummary } from "@/features/account";
import { samePetId } from "@/shared/lib/ids";
import { formatMoney } from "@/shared/lib/format-money";

import type { OrderItem } from "../api/types";

function resolvePetName(
  petId: string | null,
  pets: readonly OwnerPetSummary[],
): string | null {
  if (!petId) return null;
  const match = pets.find((pet) => samePetId(pet.id, petId));
  return match?.name ?? "Pet on file";
}

export interface OrderItemsListProps {
  items: readonly OrderItem[];
  currency: string;
  pets?: readonly OwnerPetSummary[];
}

export function OrderItemsList({
  items,
  currency,
  pets = [],
}: OrderItemsListProps) {
  return (
    <section
      aria-labelledby="order-items-heading"
      className="space-y-4 rounded-lg border border-border-primary bg-bg-elevated p-5"
    >
      <h2
        id="order-items-heading"
        className="flex items-center gap-2 text-lg font-semibold text-text-primary"
      >
        <Package aria-hidden="true" className="size-5 text-sage-600" />
        Items
      </h2>
      <ul className="divide-y divide-border-primary">
        {items.map((item) => {
          const petName = resolvePetName(item.petId, pets);
          const componentQuantity = item.components.reduce(
            (sum, component) => sum + component.quantity,
            0,
          );
          return (
            <li key={item.id} className="space-y-2 py-3 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <p className="font-semibold text-text-primary">
                    {item.quantity} × {item.name}
                  </p>
                  <p className="text-sm text-text-secondary">
                    {formatMoney(item.unitPrice, currency)} each
                  </p>
                  {item.components.length > 0 ? (
                    <p className="text-xs font-medium text-text-secondary">
                      Custom bundle ({componentQuantity}{" "}
                      {componentQuantity === 1 ? "item" : "items"})
                    </p>
                  ) : null}
                  {petName ? (
                    <p className="inline-flex items-center gap-1 rounded-full border border-sage-200 bg-sage-50 px-2.5 py-0.5 text-xs font-medium text-sage-700 dark:border-sage-800 dark:bg-sage-900/40 dark:text-sage-300">
                      <PawPrint aria-hidden="true" className="size-3" />
                      Pet: {petName}
                    </p>
                  ) : null}
                </div>
                <p className="shrink-0 text-right text-sm font-semibold text-text-primary">
                  {formatMoney(item.lineTotal, currency)}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
