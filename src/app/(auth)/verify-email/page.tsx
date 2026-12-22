import type { Metadata } from "next";
import { Suspense } from "react";

import { VerifyEmailPanel } from "@/features/auth";
import { getClinicShellData } from "@/features/clinic-content/server";
import { Skeleton } from "@/shared/components";

export const metadata: Metadata = {
  title: "Verify your email",
};

function PanelFallback() {
  return (
    <div className="space-y-4 rounded-xl border border-border-primary bg-bg-elevated p-8 text-center">
      <Skeleton className="mx-auto size-10 rounded-full" />
      <Skeleton className="mx-auto h-8 w-56" />
      <Skeleton className="mx-auto h-4 w-full" />
      <Skeleton className="mx-auto h-11 w-44" />
    </div>
  );
}

export default async function VerifyEmailPage() {
  const clinic = await getClinicShellData();
  return (
    <Suspense fallback={<PanelFallback />}>
      <VerifyEmailPanel phone={clinic.phone} phoneHref={clinic.phoneHref} />
    </Suspense>
  );
}
