import type { Metadata } from "next";

import { getClinicShellData } from "@/features/clinic-content/server";
import { requireClientPage } from "@/features/auth/server";
import { CheckoutPageView } from "@/features/checkout";

export const metadata: Metadata = {
  title: "Checkout",
};

export default async function CheckoutPage() {
  const { session } = await requireClientPage("/checkout");
  const clinic = await getClinicShellData();

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-3xl font-semibold tracking-tight text-text-primary">
          Checkout
        </h1>
        <p className="text-text-secondary">
          Choose how to receive your order and review the total before
          continuing to secure payment.
        </p>
      </div>
      <CheckoutPageView
        phone={clinic.phone}
        phoneHref={clinic.phoneHref}
        emailVerified={session.emailVerified}
        clinicAddress={clinic.address}
      />
    </div>
  );
}
