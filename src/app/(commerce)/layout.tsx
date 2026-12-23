import type { ReactNode } from "react";

import { OwnerShell } from "@/app/_components/owner-shell";
import { getClinicShellData } from "@/features/clinic-content/server";

/**
 * Commerce chrome (cart and checkout). Pages guard their own client session
 * with their exact path so returnTo stays accurate after a login redirect.
 */
export const dynamic = "force-dynamic";

export default async function CommerceLayout({
  children,
}: {
  children: ReactNode;
}) {
  const clinic = await getClinicShellData();
  return (
    <OwnerShell clinic={clinic}>
      <div className="container-clinic py-8 sm:py-10">{children}</div>
    </OwnerShell>
  );
}
