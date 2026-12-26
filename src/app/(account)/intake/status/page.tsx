import type { Metadata } from "next";

import { requireClientPage } from "@/features/auth/server";
import { IntakeStatusView } from "@/features/care";
import { getClinicShellData } from "@/features/clinic-content/server";

export const metadata: Metadata = {
  title: "Check intake status",
  description:
    "Check the status of a new-client intake you submitted while signed in.",
};

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function IntakeStatusPage({
  searchParams,
}: PageProps<"/intake/status">) {
  const params = await searchParams;
  const initialId = firstValue(params.id)?.trim();
  const search = new URLSearchParams();
  if (initialId) search.set("id", initialId);
  const query = search.toString();
  const returnTo = query ? `/intake/status?${query}` : "/intake/status";
  await requireClientPage(returnTo);
  const clinic = await getClinicShellData();

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight text-text-primary">
          Check your intake status
        </h1>
        <p className="text-text-secondary">
          Check a new-client intake you submitted while signed in. Appointment
          requests can&apos;t be checked online yet.
        </p>
      </div>
      <IntakeStatusView
        initialId={initialId}
        phone={clinic.phone}
        phoneHref={clinic.phoneHref}
      />
    </div>
  );
}
