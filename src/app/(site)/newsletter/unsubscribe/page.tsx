import type { Metadata } from "next";
import { Suspense } from "react";

import { getClinicShellData } from "@/features/clinic-content/server";
import { NewsletterStatus } from "@/features/publishing";
import { Skeleton } from "@/shared/components";

export const metadata: Metadata = {
  title: "Newsletter unsubscribe",
};

function StatusFallback() {
  return (
    <div className="mx-auto max-w-lg space-y-4 rounded-xl border border-border-primary bg-bg-elevated p-8 text-center">
      <Skeleton className="mx-auto size-10 rounded-full" />
      <Skeleton className="mx-auto h-8 w-52" />
      <Skeleton className="mx-auto h-4 w-full" />
    </div>
  );
}

export default async function NewsletterUnsubscribePage() {
  const clinic = await getClinicShellData();
  return (
    <div className="container-clinic py-10 sm:py-14">
      <Suspense fallback={<StatusFallback />}>
        <NewsletterStatus
          kind="unsubscribe"
          phone={clinic.phone}
          phoneHref={clinic.phoneHref}
        />
      </Suspense>
    </div>
  );
}
