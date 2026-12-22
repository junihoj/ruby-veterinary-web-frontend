import type { Metadata } from "next";
import { Suspense } from "react";

import { ResetPasswordPanel } from "@/features/auth";
import { getClinicShellData } from "@/features/clinic-content/server";
import { Skeleton } from "@/shared/components";

export const metadata: Metadata = {
  title: "Reset password",
};

function PanelFallback() {
  return (
    <div className="space-y-4 rounded-xl border border-border-primary bg-bg-elevated p-8">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-12 w-full" />
    </div>
  );
}

export default async function ResetPasswordPage() {
  const clinic = await getClinicShellData();
  return (
    <Suspense fallback={<PanelFallback />}>
      <ResetPasswordPanel phone={clinic.phone} phoneHref={clinic.phoneHref} />
    </Suspense>
  );
}
