import type { ReactNode } from "react";

import { AuthShell } from "@/app/_components/auth-shell";
import { getClinicShellData } from "@/features/clinic-content/server";

/** Auth pages stay static/ISR; forms are client islands. */
export const revalidate = 60;

export default async function AuthLayout({ children }: { children: ReactNode }) {
  const clinic = await getClinicShellData();
  return <AuthShell clinic={clinic}>{children}</AuthShell>;
}
