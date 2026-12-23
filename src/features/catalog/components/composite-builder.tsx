"use client";

import { cn } from "@/shared/utils/cn";
import { formatMoney } from "@/shared/lib/format-money";

import type { CompositeOptionMeta, ProductSlot } from "../api/types";
import { RxBadge } from "./rx-badge";

export interface CompositeBuilderProps {
  slots: readonly ProductSlot[];
  selectedOptionIds: Record<string, string[]>;
  optionMeta: Record<string, CompositeOptionMeta>;
  currency: string | null;
  onToggle: (slotId: string, optionId: string) => void;
}

function slotHint(minSelect: number, maxSelect: number): string {
  if (minSelect === maxSelect && minSelect === 1) return "Choose 1";
  if (minSelect === 0 && maxSelect === 1) return "Optional - choose up to 1";
  if (minSelect === 0) return `Optional - choose up to ${maxSelect}`;
  if (minSelect === maxSelect) return `Choose ${minSelect}`;
  return `Choose ${minSelect} to ${maxSelect}`;
}

/**
 * Composite product builder. Honors each slot's minSelect/maxSelect and shows
 * only API-provided option prices; no total is invented client-side.
 */
export function CompositeBuilder({
  slots,
  selectedOptionIds,
  optionMeta,
  currency,
  onToggle,
}: CompositeBuilderProps) {
  const orderedSlots = [...slots].sort(
    (left, right) => left.position - right.position,
  );

  return (
    <div className="space-y-5">
      {orderedSlots.map((slot) => {
        const selected = selectedOptionIds[slot.id] ?? [];
        const inputType = slot.maxSelect === 1 ? "radio" : "checkbox";
        const missing = selected.length < slot.minSelect;
        return (
          <fieldset
            key={slot.id}
            className="space-y-3 rounded-lg border border-border-primary bg-bg-elevated p-4"
            aria-describedby={`slot-hint-${slot.id}`}
          >
            <legend className="px-1 text-sm font-semibold text-text-primary">
              {slot.name}
            </legend>
            <p
              id={`slot-hint-${slot.id}`}
              className="text-sm text-text-secondary"
            >
              {slot.description ? `${slot.description} ` : null}
              {slotHint(slot.minSelect, slot.maxSelect)}
            </p>
            {slot.options.length === 0 ? (
              <p className="text-sm text-text-secondary">
                No options are available in this group right now.
              </p>
            ) : (
              <ul className="space-y-2">
                {slot.options.map((option) => {
                  const variantId =
                    option.variantId ?? optionMeta[option.id]?.variantId ?? null;
                  const unavailable = !variantId;
                  const isSelected = selected.includes(option.id);
                  const atLimit =
                    !isSelected && selected.length >= slot.maxSelect;
                  const disabled = unavailable || atLimit;
                  const rxRequired =
                    optionMeta[option.id]?.requiresPrescription === true;
                  const inputId = `composite-${slot.id}-${option.id}`;
                  return (
                    <li key={option.id}>
                      <label
                        htmlFor={inputId}
                        className={cn(
                          "flex cursor-pointer items-start gap-3 rounded-md border p-3 text-sm outline-none focus-within:ring-[3px] focus-within:ring-ring/50",
                          isSelected
                            ? "border-primary bg-sage-50 dark:bg-sage-900/20"
                            : "border-border-primary bg-bg-primary",
                          disabled && "cursor-not-allowed opacity-70",
                        )}
                      >
                        <input
                          id={inputId}
                          type={inputType}
                          name={`composite-slot-${slot.id}`}
                          value={option.id}
                          checked={isSelected}
                          disabled={disabled}
                          onChange={() => onToggle(slot.id, option.id)}
                          className="mt-0.5 size-4 shrink-0 accent-primary"
                        />
                        <span className="min-w-0 flex-1 space-y-1">
                          <span className="flex flex-wrap items-center gap-2 font-medium text-text-primary">
                            {option.name}
                            {rxRequired ? <RxBadge /> : null}
                          </span>
                          <span className="flex flex-wrap items-center gap-2 text-xs text-text-secondary">
                            {option.quantity > 1 ? (
                              <span>Includes {option.quantity}</span>
                            ) : null}
                            {option.priceOverride ? (
                              <span>
                                Option price{" "}
                                {formatMoney(option.priceOverride, currency)}
                              </span>
                            ) : null}
                            {unavailable ? (
                              <span>Unavailable right now</span>
                            ) : null}
                          </span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
            {missing ? (
              <p className="text-xs font-medium text-warning">
                Choose {slot.minSelect === 1 ? "an option" : `at least ${slot.minSelect}`}{" "}
                for {slot.name}.
              </p>
            ) : null}
          </fieldset>
        );
      })}
    </div>
  );
}
