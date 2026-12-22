import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthShell } from "@/app/_components/auth-shell";
import { StaffLoginForm } from "@/features/auth";
import { getClinicShellData } from "@/features/clinic-content/server";
import { Skeleton } from "@/shared/components";

export const metadata: Metadata = {
  title: "Staff sign in",
};

function FormFallback() {
  return (
    <div className="space-y-4 rounded-xl border border-border-primary bg-bg-elevated p-8">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-12 w-full" />
    </div>
  );
}

/**
 * Staff login sits outside the protected staff layout so the guard never wraps
 * the form itself.
 */
export default async function StaffLoginPage() {
  const clinic = await getClinicShellData();
  return (
    <AuthShell clinic={clinic}>
      <Suspense fallback={<FormFallback />}>
        <StaffLoginForm phone={clinic.phone} phoneHref={clinic.phoneHref} />
      </Suspense>
    </AuthShell>
  );
}
