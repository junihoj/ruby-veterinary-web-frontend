import type { ReactNode } from "react";

import { OwnerShell } from "@/app/_components/owner-shell";
import { getClinicShellData } from "@/features/clinic-content/server";

/** Public pages are static/ISR; revalidate the shell's open/closed chip. */
export const revalidate = 60;

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const clinic = await getClinicShellData();
  return <OwnerShell clinic={clinic}>{children}</OwnerShell>;
}
