import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, HeartPulse, Mail } from "lucide-react";

import { getClinicShellData } from "@/features/clinic-content/server";
import { NewsletterForm } from "@/features/publishing";

export const metadata: Metadata = {
  title: "Newsletter",
  description:
    "Monthly clinic notes from Ruby Veterinary Clinic: seasonal warnings, vaccination reminders and new services.",
};

export const revalidate = 60;

const BENEFITS = [
  {
    title: "Seasonal reminders",
    description:
      "Helpful, plain-spoken guidance for the weather, parasites and seasonal risks in our area.",
    icon: CalendarDays,
  },
  {
    title: "Clinic updates",
    description:
      "New services, opening-hours notices and practical pet care articles from our team.",
    icon: HeartPulse,
  },
  {
    title: "One email a month",
    description:
      "No sales spam. Unsubscribe any time from every email we send.",
    icon: Mail,
  },
] as const;

export default async function NewsletterPage() {
  const clinic = await getClinicShellData();

  return (
    <div className="container-clinic space-y-10 py-10 sm:py-14">
      <div className="mx-auto max-w-2xl space-y-3 text-center">
        <p className="text-sm font-semibold uppercase tracking-wider text-sage-700 dark:text-sage-300">
          Monthly clinic notes
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-text-primary sm:text-4xl">
          Pet care advice, straight to your inbox
        </h1>
        <p className="text-lg text-text-secondary">
          One email a month: seasonal warnings, vaccination reminders and new
          services. Written by our clinic team.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_400px]">
        <div className="grid gap-5 sm:grid-cols-3 lg:grid-cols-1">
          {BENEFITS.map((benefit) => {
            const Icon = benefit.icon;
            return (
              <div
                key={benefit.title}
                className="flex gap-4 rounded-xl border border-border-primary bg-bg-elevated p-5"
              >
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-sage-50 text-sage-700 dark:bg-sage-900/40 dark:text-sage-300">
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <div className="space-y-1">
                  <h2 className="font-semibold text-text-primary">
                    {benefit.title}
                  </h2>
                  <p className="text-sm leading-relaxed text-text-secondary">
                    {benefit.description}
                  </p>
                </div>
              </div>
            );
          })}
          <p className="text-sm text-text-secondary">
            Looking for advice now?{" "}
            <Link
              href="/blog"
              className="font-medium text-brand underline-offset-4 hover:underline"
            >
              Read the clinic blog
            </Link>{" "}
            or call{" "}
            <a
              href={clinic.phoneHref}
              className="font-medium text-brand underline-offset-4 hover:underline"
            >
              {clinic.phone}
            </a>
            .
          </p>
        </div>

        <div>
          <NewsletterForm
            source="newsletter-page"
            phone={clinic.phone}
            phoneHref={clinic.phoneHref}
          />
        </div>
      </div>
    </div>
  );
}
