import type { ReactNode } from "react";

import { StaffShell } from "@/app/_components/staff-shell";
import { requireStaffPage } from "@/features/auth/server";

/** Protected staff routes are dynamic and require a staff session. */
export const dynamic = "force-dynamic";

export default async function StaffProtectedLayout({
  children,
}: {
  children: ReactNode;
}) {
  await requireStaffPage("/staff");
  return <StaffShell>{children}</StaffShell>;
}
