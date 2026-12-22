import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, Phone } from "lucide-react";

import { ServiceCard } from "@/features/clinic-content";
import type { ServiceSummary } from "@/features/clinic-content";
import { getClinicShellData, getServices } from "@/features/clinic-content/server";
import { Button, StatePanel } from "@/shared/components";

export const metadata: Metadata = {
  title: "Services",
  description:
    "Veterinary services at Ruby Veterinary Clinic with transparent baseline pricing.",
};

export const revalidate = 60;

function categoryLabel(category: string): string {
  return category
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export default async function ServicesPage() {
  const clinic = await getClinicShellData();

  let services: ServiceSummary[] | null = null;
  try {
    services = await getServices();
  } catch {
    services = null;
  }

  if (services === null) {
    return (
      <div className="container-clinic py-12 sm:py-16">
        <StatePanel
          title="Our services list is temporarily unavailable"
          description="Please call the clinic and we will help you find the right care for your pet, or try again shortly."
          phone={clinic.phone}
          phoneHref={clinic.phoneHref}
          action={
            <Button asChild variant="primary">
              <Link href="/contact">Contact the clinic</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const grouped = new Map<string, ServiceSummary[]>();
  for (const service of services) {
    const list = grouped.get(service.category) ?? [];
    list.push(service);
    grouped.set(service.category, list);
  }
  const groups = [...grouped.entries()];

  return (
    <div className="container-clinic space-y-10 py-10 sm:py-14">
      <div className="space-y-3">
        <p className="text-sm text-text-secondary">
          <Link href="/" className="hover:text-text-primary hover:underline">
            Home
          </Link>{" "}
          / <span className="text-text-primary">Services</span>
        </p>
        <div className="rounded-xl bg-bg-warm px-6 py-8 sm:px-8">
          <h1 className="text-3xl font-semibold tracking-tight text-text-primary sm:text-4xl">
            Our services
          </h1>
          <p className="mt-2 max-w-2xl text-lg text-text-secondary">
            Clear baseline pricing, honest guidance, and no surprises. Final
            quotes are confirmed at your consult.
          </p>
          {groups.length > 1 ? (
            <nav aria-label="Service categories" className="mt-5">
              <ul className="flex flex-wrap gap-2">
                {groups.map(([category]) => (
                  <li key={category}>
                    <a
                      href={`#category-${category}`}
                      className="inline-flex min-h-11 items-center rounded-full border border-border-primary bg-bg-elevated px-4 text-sm font-medium text-text-secondary hover:text-text-primary"
                    >
                      {categoryLabel(category)}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
        </div>
      </div>

      {services.length === 0 ? (
        <StatePanel
          title="Services are being updated"
          description="Please call the clinic and we will help you find the right care for your pet."
          phone={clinic.phone}
          phoneHref={clinic.phoneHref}
        />
      ) : (
        <div className="space-y-12">
          {groups.map(([category, list]) => (
            <section
              key={category}
              id={`category-${category}`}
              aria-labelledby={`category-heading-${category}`}
              className="space-y-5"
            >
              <div className="flex items-center justify-between gap-3">
                <h2
                  id={`category-heading-${category}`}
                  className="text-2xl font-semibold tracking-tight text-text-primary"
                >
                  {categoryLabel(category)}
                </h2>
              </div>
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {list.map((service) => (
                  <ServiceCard
                    key={service.id}
                    service={service}
                    phoneHref={clinic.phoneHref}
                    phoneLabel={clinic.phone}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <section className="rounded-xl bg-sage-50 p-6 sm:p-8 dark:bg-bg-secondary">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold text-text-primary">
              Not sure which service you need?
            </h2>
            <p className="text-sm text-text-secondary">
              Call us and we&apos;ll point you in the right direction.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button asChild variant="brand-emergency">
              <a href={clinic.phoneHref}>
                <Phone aria-hidden="true" />
                Call {clinic.phone}
              </a>
            </Button>
            <Button asChild variant="primary">
              <Link href="/contact#appointment-request">
                <CalendarClock aria-hidden="true" />
                Book appointment
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
