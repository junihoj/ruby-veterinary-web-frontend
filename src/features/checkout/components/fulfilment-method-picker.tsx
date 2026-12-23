"use client";

import { MapPin, Phone, Truck } from "lucide-react";

import { Label, RadioGroup, RadioGroupItem } from "@/shared/components";

import type { FulfilmentMethod } from "../api/schemas";

export interface FulfilmentMethodPickerProps {
  value: FulfilmentMethod;
  onChange: (value: FulfilmentMethod) => void;
  clinicAddress?: string;
  phone: string;
  phoneHref: string;
}

export function FulfilmentMethodPicker({
  value,
  onChange,
  clinicAddress,
  phone,
  phoneHref,
}: FulfilmentMethodPickerProps) {
  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-semibold text-text-primary">
        How would you like to receive your order?
      </legend>
      <RadioGroup
        value={value}
        onValueChange={(next) =>
          onChange(
            next === "pickup" || next === "digital" ? next : "ship",
          )
        }
        aria-label="Fulfilment method"
        className="sm:grid-cols-3"
      >
        <div className="flex items-center gap-2 rounded-md border border-border-primary bg-bg-secondary p-3">
          <RadioGroupItem id="fulfilment-ship" value="ship" />
          <Label htmlFor="fulfilment-ship" className="flex items-center gap-1.5">
            <Truck aria-hidden="true" className="size-4 text-sage-600" />
            Ship to my address
          </Label>
        </div>
        <div className="flex items-center gap-2 rounded-md border border-border-primary bg-bg-secondary p-3">
          <RadioGroupItem id="fulfilment-pickup" value="pickup" />
          <Label
            htmlFor="fulfilment-pickup"
            className="flex items-center gap-1.5"
          >
            <MapPin aria-hidden="true" className="size-4 text-sage-600" />
            Pick up at the clinic
          </Label>
        </div>
        <div className="flex items-center gap-2 rounded-md border border-border-primary bg-bg-secondary p-3">
          <RadioGroupItem id="fulfilment-digital" value="digital" />
          <Label
            htmlFor="fulfilment-digital"
            className="flex items-center gap-1.5"
          >
            Digital download
          </Label>
        </div>
      </RadioGroup>

      {value === "pickup" ? (
        <div className="space-y-1 rounded-md border border-border-primary bg-bg-secondary p-3 text-sm text-text-secondary">
          <p className="font-medium text-text-primary">
            Ready for pickup at the clinic
          </p>
          {clinicAddress ? <p>{clinicAddress}</p> : null}
          <p>
            <a
              href={phoneHref}
              className="inline-flex min-h-9 items-center gap-1.5 font-semibold text-brand underline-offset-4 hover:underline"
            >
              <Phone aria-hidden="true" className="size-4" />
              Call {phone}
            </a>
          </p>
        </div>
      ) : null}

      {value === "digital" ? (
        <p className="rounded-md border border-border-primary bg-bg-secondary p-3 text-sm text-text-secondary">
          Digital items become available in your order downloads once payment
          is confirmed.
        </p>
      ) : null}
    </fieldset>
  );
}
