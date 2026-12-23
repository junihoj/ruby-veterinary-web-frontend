import Link from "next/link";
import { AlertTriangle, Phone } from "lucide-react";

import type { CheckoutBlocker } from "../api/types";

export interface CheckoutBlockersProps {
  blockers: readonly CheckoutBlocker[];
  phone: string;
  phoneHref: string;
}

function BlockerAction({
  code,
  phone,
  phoneHref,
}: {
  code: string;
  phone: string;
  phoneHref: string;
}) {
  if (code === "PET_REQUIRED_FOR_PRESCRIPTION") {
    return (
      <span className="flex flex-wrap items-center gap-3">
        <Link
          href="/cart"
          className="inline-flex min-h-9 items-center font-semibold text-brand underline-offset-4 hover:underline"
        >
          Choose a pet in your cart
        </Link>
        <Link
          href="/account/pets"
          className="inline-flex min-h-9 items-center font-semibold text-brand underline-offset-4 hover:underline"
        >
          View my pets
        </Link>
      </span>
    );
  }
  if (code === "PRIMARY_VET_REQUIRED") {
    return (
      <span className="flex flex-wrap items-center gap-3">
        <a
          href={phoneHref}
          className="inline-flex min-h-9 items-center gap-1.5 font-semibold text-brand underline-offset-4 hover:underline"
        >
          <Phone aria-hidden="true" className="size-4" />
          Call {phone}
        </a>
        <Link
          href="/contact"
          className="inline-flex min-h-9 items-center font-semibold text-brand underline-offset-4 hover:underline"
        >
          Contact the clinic
        </Link>
      </span>
    );
  }
  return (
    <Link
      href="/cart"
      className="inline-flex min-h-9 items-center font-semibold text-brand underline-offset-4 hover:underline"
    >
      Review your cart
    </Link>
  );
}

export function CheckoutBlockers({
  blockers,
  phone,
  phoneHref,
}: CheckoutBlockersProps) {
  if (blockers.length === 0) return null;
  return (
    <section
      role="alert"
      aria-labelledby="checkout-blockers-heading"
      className="space-y-3 rounded-md border border-warning-border bg-warning-bg p-4 text-sm text-warning"
    >
      <h2
        id="checkout-blockers-heading"
        className="flex items-center gap-2 text-base font-semibold"
      >
        <AlertTriangle aria-hidden="true" className="size-4" />
        Before you can place your order
      </h2>
      <ul className="space-y-3">
        {blockers.map((blocker, index) => (
          <li key={`${blocker.code}-${index}`} className="space-y-1">
            <p className="text-text-primary">{blocker.message}</p>
            <BlockerAction
              code={blocker.code}
              phone={phone}
              phoneHref={phoneHref}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
