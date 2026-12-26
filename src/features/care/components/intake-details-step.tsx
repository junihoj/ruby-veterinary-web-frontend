"use client";

import { AlertCircle } from "lucide-react";

import {
  Button,
  Checkbox,
  Input,
  Label,
} from "@/shared/components";

import type { IntakeDetailsValues } from "../api/schemas";

export type IntakeDetailsErrors = Partial<
  Record<keyof IntakeDetailsValues, string>
>;

export interface IntakeDetailsStepProps {
  values: IntakeDetailsValues;
  errors: IntakeDetailsErrors;
  onChange: (patch: Partial<IntakeDetailsValues>) => void;
  onContinue: () => void;
}

function FieldError({
  id,
  message,
}: {
  id: string;
  message: string | undefined;
}) {
  if (!message) return null;
  return (
    <p
      id={id}
      role="alert"
      className="flex items-start gap-1.5 text-sm text-destructive"
    >
      <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      {message}
    </p>
  );
}

export function IntakeDetailsStep({
  values,
  errors,
  onChange,
  onContinue,
}: IntakeDetailsStepProps) {
  const hasErrors = Object.values(errors).some(Boolean);

  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        onContinue();
      }}
    >
      <p className="text-sm leading-relaxed text-text-secondary">
        Tell us how to reach you. The clinic adds your pet records when
        reviewing your intake - you can mention your pets&apos; names in the
        medical history notes if you like.
      </p>

      {hasErrors ? (
        <div
          role="alert"
          className="rounded-md border border-error-border bg-error-bg p-3 text-sm text-error"
        >
          Please check the highlighted fields before continuing.
        </div>
      ) : null}

      <fieldset className="space-y-4">
        <legend className="text-base font-semibold text-text-primary">
          Your details
        </legend>

        <div className="space-y-2">
          <Label htmlFor="intake-contact-name">Your full name (required)</Label>
          <Input
            id="intake-contact-name"
            name="contactName"
            autoComplete="name"
            value={values.contactName}
            onChange={(event) => onChange({ contactName: event.target.value })}
            aria-invalid={Boolean(errors.contactName)}
            aria-describedby={
              errors.contactName ? "intake-contact-name-error" : undefined
            }
          />
          <FieldError
            id="intake-contact-name-error"
            message={errors.contactName}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="intake-contact-phone">Phone (required)</Label>
            <Input
              id="intake-contact-phone"
              name="contactPhone"
              type="tel"
              autoComplete="tel"
              placeholder="+2348012345678"
              value={values.contactPhone}
              onChange={(event) => onChange({ contactPhone: event.target.value })}
              aria-invalid={Boolean(errors.contactPhone)}
              aria-describedby={
                errors.contactPhone
                  ? "intake-contact-phone-hint intake-contact-phone-error"
                  : "intake-contact-phone-hint"
              }
            />
            <p
              id="intake-contact-phone-hint"
              className="text-sm text-text-secondary"
            >
              International format, e.g. +2348012345678.
            </p>
            <FieldError
              id="intake-contact-phone-error"
              message={errors.contactPhone}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="intake-contact-email">Email (required)</Label>
            <Input
              id="intake-contact-email"
              name="contactEmail"
              type="email"
              autoComplete="email"
              value={values.contactEmail}
              onChange={(event) => onChange({ contactEmail: event.target.value })}
              aria-invalid={Boolean(errors.contactEmail)}
              aria-describedby={
                errors.contactEmail ? "intake-contact-email-error" : undefined
              }
            />
            <FieldError
              id="intake-contact-email-error"
              message={errors.contactEmail}
            />
          </div>
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-base font-semibold text-text-primary">
          Address (optional)
        </legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="intake-address-line1">Address line 1 (optional)</Label>
            <Input
              id="intake-address-line1"
              name="addressLine1"
              autoComplete="address-line1"
              value={values.addressLine1}
              onChange={(event) => onChange({ addressLine1: event.target.value })}
              aria-invalid={Boolean(errors.addressLine1)}
              aria-describedby={
                errors.addressLine1 ? "intake-address-line1-error" : undefined
              }
            />
            <FieldError
              id="intake-address-line1-error"
              message={errors.addressLine1}
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="intake-address-line2">Address line 2 (optional)</Label>
            <Input
              id="intake-address-line2"
              name="addressLine2"
              autoComplete="address-line2"
              value={values.addressLine2}
              onChange={(event) => onChange({ addressLine2: event.target.value })}
              aria-invalid={Boolean(errors.addressLine2)}
              aria-describedby={
                errors.addressLine2 ? "intake-address-line2-error" : undefined
              }
            />
            <FieldError
              id="intake-address-line2-error"
              message={errors.addressLine2}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="intake-city">Town or city (optional)</Label>
            <Input
              id="intake-city"
              name="city"
              autoComplete="address-level2"
              value={values.city}
              onChange={(event) => onChange({ city: event.target.value })}
              aria-invalid={Boolean(errors.city)}
              aria-describedby={errors.city ? "intake-city-error" : undefined}
            />
            <FieldError id="intake-city-error" message={errors.city} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="intake-postal-code">Postcode (optional)</Label>
            <Input
              id="intake-postal-code"
              name="postalCode"
              autoComplete="postal-code"
              value={values.postalCode}
              onChange={(event) =>
                onChange({ postalCode: event.target.value })
              }
              aria-invalid={Boolean(errors.postalCode)}
              aria-describedby={
                errors.postalCode ? "intake-postal-code-error" : undefined
              }
            />
            <FieldError
              id="intake-postal-code-error"
              message={errors.postalCode}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="intake-country">Country code (optional)</Label>
            <Input
              id="intake-country"
              name="country"
              autoComplete="country"
              maxLength={2}
              placeholder="GB"
              value={values.country}
              onChange={(event) =>
                onChange({ country: event.target.value.toUpperCase() })
              }
              aria-invalid={Boolean(errors.country)}
              aria-describedby={
                errors.country
                  ? "intake-country-hint intake-country-error"
                  : "intake-country-hint"
              }
            />
            <p id="intake-country-hint" className="text-sm text-text-secondary">
              2-letter code, e.g. GB.
            </p>
            <FieldError id="intake-country-error" message={errors.country} />
          </div>
        </div>
      </fieldset>

      <div className="flex items-start gap-3">
        <Checkbox
          id="intake-existing-client"
          checked={values.existingClient}
          onCheckedChange={(checked) =>
            onChange({ existingClient: checked === true })
          }
        />
        <div className="space-y-0.5">
          <Label htmlFor="intake-existing-client" className="font-normal">
            I already have a file with the clinic
          </Label>
          <p className="text-sm text-text-secondary">
            Leave unchecked if you&apos;re new to the clinic.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <Button type="submit" variant="primary" size="lg">
          Continue to medical history
        </Button>
      </div>
    </form>
  );
}
