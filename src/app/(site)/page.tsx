import Link from "next/link";
import { Clock, MapPin, Phone } from "lucide-react";

import { Button, ClinicHoursChip } from "@/shared/components";
import {
  CLINIC_TIMEZONE,
  DEFAULT_CLINIC_HOURS,
  getClinicDetails,
} from "@/shared/config/clinic";
import { getClinicOpenStatus } from "@/shared/lib/clinic-hours";

const WEEKDAY_LABELS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/**
 * Phase 0 foundation home: proves the owner shell, emergency-first hierarchy
 * and design tokens. Phase 1 expands this into the full homepage.
 */
export default function HomePage() {
  const clinic = getClinicDetails();
  const status = getClinicOpenStatus(
    new Date(),
    DEFAULT_CLINIC_HOURS,
    CLINIC_TIMEZONE,
  );
  const orderedHours = [...DEFAULT_CLINIC_HOURS].sort(
    (left, right) => ((left.weekday + 6) % 7) - ((right.weekday + 6) % 7),
  );

  return (
    <>
      <section className="bg-bg-warm py-12 sm:py-16">
        <div className="container-clinic grid items-start gap-8 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="space-y-5">
            <p className="text-sm font-semibold uppercase tracking-wider text-ruby-700 dark:text-ruby-400">
              Ruby Veterinary Clinic · {clinic.address}
            </p>
            <h1 className="max-w-2xl text-4xl font-semibold leading-tight tracking-tight text-text-primary sm:text-5xl">
              Calm, attentive care for your pet — with a clinic line that
              answers when it matters.
            </h1>
            <p className="max-w-xl text-lg text-text-secondary">
              Preventive care, diagnostics and everyday treatment in London.
              If your pet needs urgent help, call the clinic now and our team
              will guide you.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Button asChild variant="brand-emergency" size="emergency">
                <a href={clinic.phoneHref}>
                  <Phone aria-hidden="true" />
                  Call now · {clinic.phone}
                </a>
              </Button>
              <Button asChild variant="primary" size="lg">
                <Link href="/contact">Book an appointment</Link>
              </Button>
            </div>
            <p className="text-sm text-text-secondary">
              Prefer not to wait online? Call{" "}
              <a
                href={clinic.phoneHref}
                className="font-semibold text-brand underline-offset-4 hover:underline"
              >
                {clinic.phone}
              </a>{" "}
              during opening hours.
            </p>
          </div>

          <aside
            aria-label="Clinic hours and contact"
            className="space-y-5 rounded-xl border border-border-primary bg-bg-elevated p-6 shadow-md"
          >
            <div className="space-y-1">
              <h2 className="text-xl font-semibold text-text-primary">
                Visit the clinic
              </h2>
              <ClinicHoursChip status={status} />
            </div>
            <dl className="space-y-3 text-sm">
              <div className="flex gap-3">
                <dt className="sr-only">Address</dt>
                <MapPin
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-text-tertiary"
                />
                <dd className="text-text-primary">{clinic.address}</dd>
              </div>
              <div className="flex gap-3">
                <dt className="sr-only">Emergency phone</dt>
                <Phone
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-text-tertiary"
                />
                <dd>
                  <a
                    href={clinic.phoneHref}
                    className="font-semibold text-brand underline-offset-4 hover:underline"
                  >
                    {clinic.phone}
                  </a>
                </dd>
              </div>
              <div className="flex gap-3">
                <dt className="sr-only">Opening hours</dt>
                <Clock
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-text-tertiary"
                />
                <dd className="space-y-1 text-text-secondary">
                  {orderedHours.map((day) => (
                    <p key={day.weekday} className="flex justify-between gap-4">
                      <span>{WEEKDAY_LABELS[day.weekday]}</span>
                      <span>
                        {day.closed
                          ? "Closed"
                          : `${day.opensAt}–${day.closesAt}`}
                      </span>
                    </p>
                  ))}
                </dd>
              </div>
            </dl>
          </aside>
        </div>
      </section>
    </>
  );
}
