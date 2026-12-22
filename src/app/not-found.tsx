import Link from "next/link";
import type { Metadata } from "next";
import { Phone } from "lucide-react";

import { Button } from "@/shared/components";

export const metadata: Metadata = {
  title: "Page not found",
};

const EMERGENCY_PHONE = "+2348139640640";
const EMERGENCY_PHONE_HREF = "tel:+2348139640640";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-bg-warm px-6 py-16 text-center">
      <p className="text-sm font-semibold uppercase tracking-wider text-ruby-700">
        404 · Page not found
      </p>
      <h1 className="max-w-xl text-3xl font-semibold tracking-tight text-text-primary">
        We couldn&apos;t find that page
      </h1>
      <p className="max-w-md text-text-secondary">
        The link may be out of date. If your pet needs urgent help, call the
        clinic now.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button asChild variant="brand-emergency" size="lg">
          <a href={EMERGENCY_PHONE_HREF}>
            <Phone aria-hidden="true" />
            Call now · {EMERGENCY_PHONE}
          </a>
        </Button>
        <Button asChild variant="outline" size="lg">
          <Link href="/">Back to home</Link>
        </Button>
      </div>
    </main>
  );
}
