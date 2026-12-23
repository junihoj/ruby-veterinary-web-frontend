"use client";

import { Minus, Plus } from "lucide-react";

import { cn } from "@/shared/utils/cn";

export interface QuantityStepperProps {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
  busy?: boolean;
  /** Accessible label for the group, e.g. "Quantity for Flea & Tick Spot-On". */
  label: string;
  className?: string;
}

/** Accessible quantity control with 44px touch targets for cart lines. */
export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max = 999,
  disabled = false,
  busy = false,
  label,
  className,
}: QuantityStepperProps) {
  const canDecrease = !disabled && !busy && value > min;
  const canIncrease = !disabled && !busy && value < max;

  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "inline-flex items-center gap-1 rounded-md border border-border-primary bg-bg-primary p-1",
        className,
      )}
    >
      <button
        type="button"
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={!canDecrease}
        aria-label={`Decrease quantity for ${label}`}
        className="inline-flex size-11 items-center justify-center rounded-md text-text-primary outline-none hover:bg-bg-secondary focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50"
      >
        <Minus aria-hidden="true" className="size-4" />
      </button>
      <span
        aria-live="polite"
        aria-atomic="true"
        className="min-w-8 text-center text-sm font-semibold text-text-primary"
      >
        {value}
      </span>
      <button
        type="button"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={!canIncrease}
        aria-label={`Increase quantity for ${label}`}
        className="inline-flex size-11 items-center justify-center rounded-md text-text-primary outline-none hover:bg-bg-secondary focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50"
      >
        <Plus aria-hidden="true" className="size-4" />
      </button>
      {busy ? (
        <span role="status" className="sr-only">
          Updating quantity
        </span>
      ) : null}
    </div>
  );
}
