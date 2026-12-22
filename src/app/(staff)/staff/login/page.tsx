import type { Metadata } from "next";
import Link from "next/link";

import { AuthShell } from "@/app/_components/auth-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components";

export const metadata: Metadata = {
  title: "Staff sign in",
};

/**
 * Staff login sits outside the protected staff layout so the guard never wraps
 * the form itself. Phase 5 adds the credentialed form.
 */
export default function StaffLoginPage() {
  return (
    <AuthShell>
      <Card>
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl">Staff sign in</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-text-secondary">
          <p>
            The staff sign-in form is being connected in the staff operations
            phase.
          </p>
          <Link
            href="/"
            className="inline-flex font-semibold text-brand underline-offset-4 hover:underline"
          >
            Back to clinic site
          </Link>
        </CardContent>
      </Card>
    </AuthShell>
  );
}
