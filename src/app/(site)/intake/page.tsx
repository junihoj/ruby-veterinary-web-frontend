import type { Metadata } from "next";
import Link from "next/link";

import { IntakeStepper } from "@/features/care";
import { getClinicShellData } from "@/features/clinic-content/server";

export const metadata: Metadata = {
  title: "New-client intake",
  description:
    "Send your details and past medical records to the Ruby Veterinary Clinic before your first visit.",
};

export const revalidate = 60;

export default async function IntakePage() {
  const clinic = await getClinicShellData();
  return (
    <div className="container-clinic py-10 sm:py-14">
      <div className="mx-auto max-w-3xl space-y-6">
        <nav aria-label="Breadcrumb" className="text-sm text-text-secondary">
          <ol className="flex items-center gap-2">
            <li>
              <Link href="/" className="hover:text-text-primary">
                Home
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="text-text-primary">
              New-client intake
            </li>
          </ol>
        </nav>

        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight text-text-primary sm:text-4xl">
            New-client intake
          </h1>
          <p className="text-base leading-relaxed text-text-secondary">
            Tell us how to reach you and share any past medical records before
            your first visit. Takes a few minutes and isn&apos;t a confirmed
            appointment - our team reviews every intake and will contact you.
          </p>
        </div>

        <IntakeStepper phone={clinic.phone} phoneHref={clinic.phoneHref} />
      </div>
    </div>
  );
}
