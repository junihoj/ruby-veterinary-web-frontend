"use client";

import { cn } from "@/shared/utils/cn";

import type { ProductOption, ProductVariant } from "../api/types";
import { ProductPrice } from "./product-price";
import { StockState } from "./stock-state";

export interface VariantPickerProps {
  variants: readonly ProductVariant[];
  selectedVariantId: string;
  onSelect: (variantId: string) => void;
  options?: readonly ProductOption[];
}

/**
 * Accessible variant selector. Inactive or zero-stock variants are disabled
 * and labelled "Out of stock" / "Currently unavailable".
 */
export function VariantPicker({
  variants,
  selectedVariantId,
  onSelect,
}: VariantPickerProps) {
  if (variants.length === 0) return null;

  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-medium text-text-primary">
        Choose an option
      </legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {variants.map((variant) => {
          const unavailable = !variant.active || variant.availableQuantity <= 0;
          const selected = variant.id === selectedVariantId;
          const optionValues = variant.optionValues ?? [];
          return (
            <label
              key={variant.id}
              className={cn(
                "relative flex cursor-pointer flex-col gap-1.5 rounded-lg border p-4 outline-none transition-colors focus-within:ring-[3px] focus-within:ring-ring/50",
                selected
                  ? "border-primary bg-sage-50 dark:bg-sage-900/20"
                  : "border-border-primary bg-bg-elevated hover:border-primary/60",
                unavailable && "cursor-not-allowed opacity-70",
              )}
            >
              <input
                type="radio"
                name="product-variant"
                value={variant.id}
                checked={selected}
                disabled={unavailable}
                onChange={() => onSelect(variant.id)}
                className="sr-only"
              />
              <span className="text-sm font-semibold text-text-primary">
                {variant.name}
              </span>
              {optionValues.length > 0 ? (
                <span className="text-xs text-text-secondary">
                  {optionValues
                    .map(
                      (value) =>
                        `${value.optionName}: ${value.value}`,
                    )
                    .join(" / ")}
                </span>
              ) : null}
              <span className="font-mono text-xs text-text-secondary">
                {variant.sku}
              </span>
              <ProductPrice
                amount={variant.price}
                currency={variant.currency}
                compareAtPrice={variant.compareAtPrice}
                className="text-sm"
              />
              <StockState
                availableQuantity={variant.availableQuantity}
                active={variant.active}
                className="text-xs"
              />
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
