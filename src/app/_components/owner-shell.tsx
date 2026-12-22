import Link from "next/link";
import type { ReactNode } from "react";
import { MapPin, Phone } from "lucide-react";

import { ChatMount } from "@/components/chat/ChatMount";
import { ClinicHoursChip, EmergencyCallBar } from "@/shared/components";
import {
  CLINIC_TIMEZONE,
  DEFAULT_CLINIC_HOURS,
  getClinicDetails,
} from "@/shared/config/clinic";
import { getClinicOpenStatus } from "@/shared/lib/clinic-hours";

import { OwnerAccountMenu } from "./owner-account-menu";

const NAV_LINKS = [
  { href: "/services", label: "Services" },
  { href: "/store", label: "Store" },
  { href: "/blog", label: "Blog" },
  { href: "/contact", label: "Contact" },
] as const;

/**
 * Owner-facing shell for public and account pages. Emergency phone, open/closed
 * state and location are static markup rendered before any client island.
 */
export function OwnerShell({ children }: { children: ReactNode }) {
  const clinic = getClinicDetails();
  const status = getClinicOpenStatus(
    new Date(),
    DEFAULT_CLINIC_HOURS,
    CLINIC_TIMEZONE,
  );

  return (
    <div className="flex min-h-dvh flex-col bg-bg-primary pb-24 md:pb-0">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <EmergencyCallBar phone={clinic.phone} phoneHref={clinic.phoneHref} />

      <header
        role="banner"
        className="border-b border-border-primary bg-bg-primary"
      >
        <div className="container-clinic flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
          <Link
            href="/"
            className="text-lg font-semibold tracking-tight text-brand outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            Ruby Veterinary
          </Link>

          <nav
            aria-label="Primary"
            className="order-3 w-full md:order-2 md:w-auto"
          >
            <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-medium text-text-secondary">
              {NAV_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="inline-flex min-h-11 items-center rounded-md px-1 hover:text-text-primary"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  href="/staff/login"
                  className="inline-flex min-h-11 items-center rounded-md px-1 hover:text-text-primary"
                >
                  Staff
                </Link>
              </li>
            </ul>
          </nav>

          <div className="order-2 flex items-center gap-2 md:order-3">
            <OwnerAccountMenu />
          </div>
        </div>
      </header>

      <div className="border-b border-border-primary bg-surface-warm">
        <div className="container-clinic flex flex-wrap items-center gap-x-5 gap-y-1.5 py-2 text-sm text-text-secondary">
          <ClinicHoursChip status={status} />
          <span className="inline-flex items-center gap-1.5">
            <MapPin aria-hidden="true" className="size-4 text-text-tertiary" />
            {clinic.address}
          </span>
          <span className="hidden text-text-secondary md:inline">
            {clinic.hoursSummary}
          </span>
        </div>
      </div>

      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>

      <footer className="border-t border-border-primary bg-bg-secondary">
        <div className="container-clinic grid gap-6 py-8 text-sm text-text-secondary sm:grid-cols-3">
          <div className="space-y-1.5">
            <p className="font-semibold text-text-primary">{clinic.name}</p>
            <p>{clinic.address}</p>
            <p>{clinic.timezone}</p>
          </div>
          <div className="space-y-1.5">
            <p className="font-medium text-text-primary">Opening hours</p>
            <p>Monday–Friday: 09:00–18:00</p>
            <p>Saturday: 09:00–13:00</p>
            <p>Sunday: closed (emergency line 24/7)</p>
          </div>
          <div className="space-y-1.5">
            <p className="font-medium text-text-primary">
              Emergency &amp; contact
            </p>
            <a
              href={clinic.phoneHref}
              className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-brand underline-offset-4 hover:underline"
            >
              <Phone aria-hidden="true" className="size-4" />
              {clinic.phone}
            </a>
            <p>
              <Link
                href="/privacy"
                className="underline-offset-4 hover:text-text-primary hover:underline"
              >
                Privacy
              </Link>
            </p>
          </div>
        </div>
      </footer>

      <ChatMount />
    </div>
  );
}
