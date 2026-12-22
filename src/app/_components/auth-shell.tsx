import Link from "next/link";
import type { ReactNode } from "react";
import { MapPin, Phone } from "lucide-react";

import { ClinicHoursChip, EmergencyCallBar } from "@/shared/components";
import {
  getFallbackClinicShellData,
  type ClinicShellData,
} from "@/shared/config/clinic-shell";

/**
 * Minimal auth shell: static emergency header, open-now status and location are
 * visible within the first screen, with no owner navigation or chat widget.
 */
export function AuthShell({
  children,
  clinic = getFallbackClinicShellData(),
}: {
  children: ReactNode;
  clinic?: ClinicShellData;
}) {
  const status = clinic.hoursStatus;

  return (
    <div className="flex min-h-dvh flex-col bg-bg-warm pb-24 md:pb-0">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <EmergencyCallBar phone={clinic.phone} phoneHref={clinic.phoneHref} />

      <header className="border-b border-border-primary bg-bg-primary">
        <div className="container-clinic flex items-center justify-between gap-4 py-3">
          <Link
            href="/"
            className="text-lg font-semibold tracking-tight text-brand"
          >
            Ruby Veterinary
          </Link>
          <p className="text-sm text-text-secondary">
            Safe, secure account access
          </p>
        </div>
      </header>

      <div className="border-b border-border-primary bg-surface-warm">
        <div className="container-clinic flex flex-wrap items-center gap-x-5 gap-y-1.5 py-2 text-sm text-text-secondary">
          <ClinicHoursChip status={status} />
          <span className="inline-flex items-center gap-1.5">
            <MapPin aria-hidden="true" className="size-4 text-text-secondary" />
            {clinic.address}
          </span>
          <a
            href={clinic.phoneHref}
            className="ml-auto hidden items-center gap-1.5 font-semibold text-brand underline-offset-4 hover:underline sm:inline-flex"
          >
            <Phone aria-hidden="true" className="size-4" />
            {clinic.phone}
          </a>
        </div>
      </div>

      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        <div className="container-clinic flex w-full justify-center py-10 sm:py-14">
          <div className="w-full max-w-md">{children}</div>
        </div>
      </main>
    </div>
  );
}
