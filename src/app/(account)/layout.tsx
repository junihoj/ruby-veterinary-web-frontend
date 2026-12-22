import type { ReactNode } from "react";

import { OwnerShell } from "@/app/_components/owner-shell";
import { requireClientPage } from "@/features/auth/server";
import { getClinicShellData } from "@/features/clinic-content/server";

/** Account pages are always dynamic and session-guarded. */
export const dynamic = "force-dynamic";

export default async function AccountLayout({
  children,
}: {
  children: ReactNode;
}) {
  // Layout guards only control chrome; every account page calls its own guard.
  await requireClientPage("/account");
  const clinic = await getClinicShellData();
  return <OwnerShell clinic={clinic}>{children}</OwnerShell>;
}
