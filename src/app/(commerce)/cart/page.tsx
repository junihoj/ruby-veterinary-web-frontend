import type { Metadata } from "next";
import Link from "next/link";

import { getClinicShellData } from "@/features/clinic-content/server";
import { requireClientPage } from "@/features/auth/server";
import { CartPageView } from "@/features/cart";

export const metadata: Metadata = {
  title: "Your cart",
};

export default async function CartPage() {
  await requireClientPage("/cart");
  const clinic = await getClinicShellData();

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight text-text-primary">
          Your cart
        </h1>
        <p className="text-text-secondary">
          Review your items before checkout.{" "}
          <Link
            href="/store"
            className="font-medium text-brand underline-offset-4 hover:underline"
          >
            Continue shopping
          </Link>
        </p>
      </div>
      <CartPageView phone={clinic.phone} phoneHref={clinic.phoneHref} />
      <div className="rounded-lg border border-border-primary bg-bg-secondary p-4 text-sm text-text-secondary">
        <p>
          Need help with an order or a prescription item? Call{" "}
          <a
            href={clinic.phoneHref}
            className="font-semibold text-brand underline-offset-4 hover:underline"
          >
            {clinic.phone}
          </a>{" "}
          and our team will help.
        </p>
      </div>
    </div>
  );
}
