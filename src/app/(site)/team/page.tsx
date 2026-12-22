import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, Phone } from "lucide-react";

import { StaffCard } from "@/features/clinic-content";
import type { StaffProfile } from "@/features/clinic-content";
import {
  getClinicShellData,
  getStaff,
} from "@/features/clinic-content/server";
import { Button, StatePanel } from "@/shared/components";

export const metadata: Metadata = {
  title: "Our team",
  description:
    "Meet the veterinarians and nurses caring for pets at Ruby Veterinary Clinic.",
};

export const revalidate = 60;

export default async function TeamPage() {
  const clinic = await getClinicShellData();
  let staff: StaffProfile[] | null = null;
  try {
    staff = await getStaff();
  } catch {
    staff = null;
  }

  return (
    <div className="container-clinic space-y-8 py-10 sm:py-14">
      <div className="space-y-3">
        <nav aria-label="Breadcrumb" className="text-sm text-text-secondary">
          <Link href="/" className="hover:text-text-primary hover:underline">
            Home
          </Link>{" "}
          / <span className="text-text-primary">Our team</span>
        </nav>
        <div className="rounded-xl bg-bg-warm px-6 py-8 sm:px-8">
          <h1 className="text-3xl font-semibold tracking-tight text-text-primary sm:text-4xl">
            The people who care for your pet
          </h1>
          <p className="mt-2 max-w-2xl text-lg text-text-secondary">
            Licensed, accredited, and happy to answer your questions.
          </p>
        </div>
      </div>

      {staff === null ? (
        <StatePanel
          title="Team profiles are temporarily unavailable"
          description="Please call the clinic and our team will be glad to help you and your pet."
          phone={clinic.phone}
          phoneHref={clinic.phoneHref}
        />
      ) : staff.length === 0 ? (
        <StatePanel
          title="Team profiles are coming soon"
          description="Call the clinic and we will be happy to introduce you to the team."
          phone={clinic.phone}
          phoneHref={clinic.phoneHref}
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {staff.map((profile) => (
            <StaffCard key={profile.id} profile={profile} />
          ))}
        </div>
      )}

      <section className="rounded-xl bg-sage-50 p-6 sm:p-8 dark:bg-bg-secondary">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold text-text-primary">
              Book an appointment with our team
            </h2>
            <p className="text-sm text-text-secondary">
              Tell us what your pet needs, or call and we&apos;ll help.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button asChild variant="primary">
              <Link href="/contact#appointment-request">
                <CalendarClock aria-hidden="true" />
                Book appointment
              </Link>
            </Button>
            <Button asChild variant="brand-emergency">
              <a href={clinic.phoneHref}>
                <Phone aria-hidden="true" />
                Call {clinic.phone}
              </a>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
