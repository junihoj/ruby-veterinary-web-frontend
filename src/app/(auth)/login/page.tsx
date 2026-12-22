import type { Metadata } from "next";
import Link from "next/link";

import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components";

export const metadata: Metadata = {
  title: "Sign in",
};

/** Phase 0 auth route scaffold; Phase 1 adds the credentialed sign-in form. */
export default function LoginPage() {
  return (
    <Card>
      <CardHeader className="space-y-1">
        <CardTitle className="text-2xl">Sign in to your account</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm text-text-secondary">
        <p>
          The sign-in form is being connected in the next phase. If you need
          help with an appointment or your pet, call the clinic.
        </p>
        <Link
          href="/"
          className="inline-flex font-semibold text-brand underline-offset-4 hover:underline"
        >
          Back to home
        </Link>
      </CardContent>
    </Card>
  );
}
