import type { ReactNode } from "react";

import { OwnerShell } from "@/app/_components/owner-shell";
import { AccountNav } from "@/features/account";
import { getClinicShellData } from "@/features/clinic-content/server";

/**
 * Account chrome only. Each account/orders page calls its own session guard
 * with its exact path so returnTo stays accurate after a login redirect.
 */
export const dynamic = "force-dynamic";

export default async function AccountLayout({
  children,
}: {
  children: ReactNode;
}) {
  const clinic = await getClinicShellData();
  return (
    <OwnerShell clinic={clinic}>
      <div className="container-clinic grid gap-8 py-8 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <AccountNav phone={clinic.phone} phoneHref={clinic.phoneHref} />
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </OwnerShell>
  );
}
