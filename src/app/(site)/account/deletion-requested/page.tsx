import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, Phone } from "lucide-react";

import { getClinicShellData } from "@/features/clinic-content/server";
import { Button, Card, CardContent } from "@/shared/components";

export const metadata: Metadata = {
  title: "Account deletion requested",
};

export const revalidate = 60;

export default async function AccountDeletionRequestedPage() {
  const clinic = await getClinicShellData();
  return (
    <div className="container-clinic py-10 sm:py-14">
      <Card className="mx-auto max-w-2xl">
        <CardContent className="space-y-4 p-6 text-center sm:p-8">
          <CheckCircle2
            aria-hidden="true"
            className="mx-auto size-10 text-success"
          />
          <h1 className="text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
            Account deletion request received
          </h1>
          <p className="text-sm leading-relaxed text-text-secondary">
            Your account has been disabled immediately and you have been signed
            out on all devices. We will contact you if we need anything else to
            process your request. Clinical and legal records may be retained
            where law requires.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Button asChild variant="brand-emergency">
              <a href={clinic.phoneHref}>
                <Phone aria-hidden="true" />
                Call {clinic.phone}
              </a>
            </Button>
            <Button asChild variant="outline">
              <Link href="/">Back to home</Link>
            </Button>
          </div>
          <p className="text-sm text-text-secondary">
            Questions about your request? Call{" "}
            <a
              href={clinic.phoneHref}
              className="font-semibold text-brand underline-offset-4 hover:underline"
            >
              {clinic.phone}
            </a>
            .
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
