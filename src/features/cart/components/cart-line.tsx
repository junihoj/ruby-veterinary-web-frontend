"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { Package, RefreshCw, Trash2 } from "lucide-react";
import { useState } from "react";

import { AppError } from "@/shared/api/errors";
import { Button, QuantityStepper } from "@/shared/components";
import { samePetId } from "@/shared/lib/ids";
import { formatMoney } from "@/shared/lib/format-money";

import { useRemoveCartItem, useUpdateCartItem, cartQueryKey } from "../hooks/use-cart";
import type { CartItem, CartPet } from "../api/types";

export interface CartLineProps {
  item: CartItem;
  pets?: readonly CartPet[];
  compact?: boolean;
}

interface LineError {
  message: string;
  refresh: boolean;
}

function describeLineError(error: unknown): LineError {
  if (!(error instanceof AppError)) {
    return {
      message: "We could not update your cart. Please try again.",
      refresh: true,
    };
  }
  if (error.code === "UNAUTHENTICATED" || error.code === "SESSION_EXPIRED") {
    return {
      message: "Your session has ended. Please sign in again.",
      refresh: false,
    };
  }
  if (error.code === "STOCK_CHANGED") {
    return {
      message:
        error.message ||
        "The available quantity changed. Refresh your cart to see what is available.",
      refresh: true,
    };
  }
  if (error.code === "ITEM_UNAVAILABLE" || error.status === 404) {
    return {
      message:
        error.message ||
        "This item is no longer available. Remove it or refresh your cart.",
      refresh: true,
    };
  }
  return { message: error.message, refresh: true };
}

function resolvePetName(
  item: CartItem,
  pets: readonly CartPet[] | undefined,
): string | null {
  if (!item.petId) return null;
  const match = pets?.find((pet) => samePetId(pet.id, item.petId));
  if (match?.name) return match.name;
  return "Pet on file";
}

export function CartLine({ item, pets, compact = false }: CartLineProps) {
  const queryClient = useQueryClient();
  const update = useUpdateCartItem();
  const remove = useRemoveCartItem();
  const [lineError, setLineError] = useState<LineError | null>(null);
  const busy = update.isPending || remove.isPending;

  const petName = resolvePetName(item, pets);
  const petChip =
    item.requiresPrescription && !petName
      ? "Pet not selected"
      : petName;
  const componentQuantity = item.components.reduce(
    (sum, component) => sum + component.quantity,
    0,
  );

  function refreshCart() {
    void queryClient.invalidateQueries({ queryKey: cartQueryKey });
  }

  function changeQuantity(nextQuantity: number) {
    if (busy || nextQuantity === item.quantity) return;
    setLineError(null);
    update.mutate(
      { itemId: item.id, input: { quantity: nextQuantity } },
      {
        onError: (error) => setLineError(describeLineError(error)),
      },
    );
  }

  function removeLine() {
    if (busy) return;
    setLineError(null);
    remove.mutate(item.id, {
      onError: (error) => setLineError(describeLineError(error)),
    });
  }

  return (
    <li
      className={
        compact
          ? "space-y-3 border-b border-border-primary py-4 last:border-b-0"
          : "space-y-4 rounded-lg border border-border-primary bg-bg-elevated p-4 sm:p-5"
      }
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <Link
            href={`/store/${item.slug}`}
            className="inline-flex min-h-9 items-center font-semibold text-text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {item.name}
          </Link>
          {item.variantName ? (
            <p className="text-sm text-text-secondary">{item.variantName}</p>
          ) : null}
          {item.components.length > 0 ? (
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-text-secondary">
              <Package aria-hidden="true" className="size-3.5" />
              Custom bundle ({componentQuantity}{" "}
              {componentQuantity === 1 ? "item" : "items"})
            </p>
          ) : null}
          {petChip ? (
            <p className="inline-flex items-center rounded-full border border-sage-200 bg-sage-50 px-2.5 py-0.5 text-xs font-medium text-sage-700 dark:border-sage-800 dark:bg-sage-900/40 dark:text-sage-300">
              Pet: {petChip}
            </p>
          ) : null}
        </div>
        <p className="shrink-0 text-right text-sm font-semibold text-text-primary">
          {formatMoney(item.lineTotal, item.currency)}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <QuantityStepper
            value={item.quantity}
            onChange={changeQuantity}
            label={item.name}
            min={1}
            max={999}
            busy={busy}
          />
          <span className="text-sm text-text-secondary">
            {formatMoney(item.unitPrice, item.currency)} each
          </span>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={removeLine}
          disabled={busy}
          aria-label={`Remove ${item.name} from cart`}
        >
          <Trash2 aria-hidden="true" />
          Remove
        </Button>
      </div>

      {lineError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-3 rounded-md border border-error-border bg-error-bg p-3 text-sm text-error"
        >
          <span>{lineError.message}</span>
          {lineError.refresh ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={refreshCart}
            >
              <RefreshCw aria-hidden="true" />
              Refresh cart
            </Button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

export interface CartLineListProps {
  items: readonly CartItem[];
  pets?: readonly CartPet[];
  compact?: boolean;
  className?: string;
}

export function CartLineList({
  items,
  pets,
  compact = false,
  className,
}: CartLineListProps) {
  return (
    <ul className={className ?? "space-y-4"}>
      {items.map((item) => (
        <CartLine key={item.id} item={item} pets={pets} compact={compact} />
      ))}
    </ul>
  );
}
