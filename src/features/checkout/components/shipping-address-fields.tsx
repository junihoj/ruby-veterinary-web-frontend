"use client";

import { Input, Label } from "@/shared/components";
import { cn } from "@/shared/utils/cn";

import type { ShippingAddressValues } from "../api/schemas";

export interface ShippingAddressFieldsProps {
  values: ShippingAddressValues;
  errors?: Partial<Record<keyof ShippingAddressValues, string>>;
  onChange: (field: keyof ShippingAddressValues, value: string) => void;
  disabled?: boolean;
  idPrefix?: string;
}

const FIELDS: Array<{
  key: keyof ShippingAddressValues;
  label: string;
  autoComplete: string;
  required: boolean;
  className?: string;
}> = [
  {
    key: "line1",
    label: "Address line 1",
    autoComplete: "address-line1",
    required: true,
    className: "sm:col-span-2",
  },
  {
    key: "line2",
    label: "Address line 2 (optional)",
    autoComplete: "address-line2",
    required: false,
    className: "sm:col-span-2",
  },
  {
    key: "city",
    label: "Town or city",
    autoComplete: "address-level2",
    required: true,
  },
  {
    key: "postalCode",
    label: "Postcode",
    autoComplete: "postal-code",
    required: true,
  },
  {
    key: "country",
    label: "Country",
    autoComplete: "country-name",
    required: true,
    className: "sm:col-span-2",
  },
];

export function ShippingAddressFields({
  values,
  errors = {},
  onChange,
  disabled = false,
  idPrefix = "shipping",
}: ShippingAddressFieldsProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {FIELDS.map((field) => {
        const id = `${idPrefix}-${field.key}`;
        const error = errors[field.key];
        const errorId = `${id}-error`;
        return (
          <div key={field.key} className={cn("space-y-1.5", field.className)}>
            <Label htmlFor={id}>
              {field.label}
              {field.required ? (
                <span aria-hidden="true" className="text-error">
                  *
                </span>
              ) : null}
            </Label>
            <Input
              id={id}
              name={field.key}
              autoComplete={field.autoComplete}
              value={values[field.key]}
              onChange={(event) => onChange(field.key, event.target.value)}
              disabled={disabled}
              required={field.required}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
            />
            {error ? (
              <p id={errorId} role="alert" className="text-xs text-error">
                {error}
              </p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
