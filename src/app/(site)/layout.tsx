import type { ReactNode } from "react";

import { OwnerShell } from "@/app/_components/owner-shell";

/** Public pages are static/ISR; revalidate the shell's open/closed chip. */
export const revalidate = 60;

export default function SiteLayout({ children }: { children: ReactNode }) {
  return <OwnerShell>{children}</OwnerShell>;
}
