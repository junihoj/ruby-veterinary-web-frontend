import type { Metadata } from "next";

import { requireClientPage } from "@/features/auth/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components";

export const metadata: Metadata = {
  title: "Your account",
};

/**
 * Phase 0 account shell proving session guards and owner-shell composition.
 * Phase 2 replaces this with the full dashboard, pets, orders entry point and
 * security pages.
 */
export default async function AccountPage() {
  const { session } = await requireClientPage("/account");
  const displayName = session.displayName?.trim() || session.email;

  return (
    <div className="container-clinic space-y-6 py-10">
      <div className="space-y-1">
        <h1 className="text-3xl font-semibold tracking-tight text-text-primary">
          Your account
        </h1>
        <p className="text-text-secondary">
          Signed in as {displayName}
          {session.emailVerified ? "" : " — please verify your email address."}
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Account dashboard</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-text-secondary">
          Pets, appointments, orders and security settings will appear here in
          the next account phase.
        </CardContent>
      </Card>
    </div>
  );
}
