import type { Metadata } from "next";
import { Suspense } from "react";

import { Skeleton } from "@/shared/components";
import { getClinicShellData } from "@/features/clinic-content/server";
import { requireClientPage } from "@/features/auth/server";
import { ReturnStatusView } from "@/features/checkout";

export const metadata: Metadata = {
  title: "Payment confirmation",
};

function firstValue(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

export default async function CheckoutReturnPage({
  searchParams,
}: PageProps<"/checkout/return">) {
  const params = await searchParams;
  const search = new URLSearchParams();
  for (const key of ["reference", "trxref"]) {
    const value = firstValue(params[key])?.trim();
    if (value) search.set(key, value);
  }
  const query = search.toString();
  const returnTo = query ? `/checkout/return?${query}` : "/checkout/return";
  await requireClientPage(returnTo);
  const clinic = await getClinicShellData();
  const reference =
    search.get("reference") ?? search.get("trxref") ?? undefined;

  return (
    <div className="space-y-6">
      <Suspense
        fallback={
          <div className="mx-auto max-w-xl space-y-4 rounded-lg border border-border-primary bg-bg-elevated p-8">
            <p role="status" className="text-sm text-text-secondary">
              Loading payment confirmation...
            </p>
            <Skeleton className="h-8 w-56" />
            <Skeleton className="h-4 w-full" />
          </div>
        }
      >
        <ReturnStatusView
          reference={reference}
          phone={clinic.phone}
          phoneHref={clinic.phoneHref}
        />
      </Suspense>
    </div>
  );
}
