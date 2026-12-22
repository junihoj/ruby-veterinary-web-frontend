import type { Metadata } from "next";

import { requireStaffPage } from "@/features/auth/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components";

export const metadata: Metadata = {
  title: "Staff dashboard",
};

/**
 * Phase 0 protected staff shell proving the separate staff guard and chrome.
 * Phase 5 replaces this with alerts, inbox and operations dashboards.
 */
export default async function StaffDashboardPage() {
  const { session } = await requireStaffPage("/staff");
  const displayName = session.displayName?.trim() || session.email;

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-text-primary">
          Staff dashboard
        </h1>
        <p className="text-text-secondary">Signed in as {displayName}</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Operations workspace</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-text-secondary">
          Alerts, triage, inbox and audit views arrive in the staff operations
          phase.
        </CardContent>
      </Card>
    </div>
  );
}
