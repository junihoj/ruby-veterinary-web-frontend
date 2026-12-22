import type { Metadata } from "next";
import { Suspense } from "react";

import { LoginForm } from "@/features/auth";
import { getClinicShellData } from "@/features/clinic-content/server";
import { Skeleton } from "@/shared/components";

export const metadata: Metadata = {
  title: "Sign in",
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

export default async function LoginPage() {
  const clinic = await getClinicShellData();
  return (
    <Suspense fallback={<FormFallback />}>
      <LoginForm phone={clinic.phone} phoneHref={clinic.phoneHref} />
    </Suspense>
  );
}
