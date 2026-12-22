import type { Metadata } from "next";

import { getClinicShellData } from "@/features/clinic-content/server";
import { requireClientPage } from "@/features/auth/server";
import { SecurityPanels } from "@/features/account";

export const metadata: Metadata = {
  title: "Security & privacy",
};

export default async function AccountSecurityPage() {
  const { session } = await requireClientPage("/account/security");
  const clinic = await getClinicShellData();

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-3xl font-semibold tracking-tight text-text-primary">
          Security &amp; privacy
        </h1>
        <p className="text-text-secondary">
          Manage your email verification, password, data export and account
          deletion requests.
        </p>
      </div>
      <SecurityPanels
        email={session.email}
        emailVerified={session.emailVerified}
        phone={clinic.phone}
        phoneHref={clinic.phoneHref}
      />
    </div>
  );
}
