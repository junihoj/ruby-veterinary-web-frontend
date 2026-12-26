import Link from "next/link";
import { CalendarClock, Phone } from "lucide-react";

import { Button, Card, CardContent } from "@/shared/components";

import { AppointmentRequestForm } from "./appointment-request-form";

export interface AppointmentRequestPageProps {
  phone: string;
  phoneHref: string;
  hoursSummary: string;
}

/**
 * Dedicated appointment-request layout. The same AppointmentRequestForm is
 * also embedded on /contact#appointment-request for existing deep links.
 */
export function AppointmentRequestPage({
  phone,
  phoneHref,
  hoursSummary,
}: AppointmentRequestPageProps) {
  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="text-sm text-text-secondary">
        <ol className="flex items-center gap-2">
          <li>
            <Link href="/" className="hover:text-text-primary">
              Home
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-text-primary">
            Book an appointment
          </li>
        </ol>
      </nav>

      <div className="space-y-1">
        <h1 className="text-3xl font-semibold tracking-tight text-text-primary sm:text-4xl">
          Request an appointment
        </h1>
        <p className="max-w-2xl text-base leading-relaxed text-text-secondary">
          Tell us about your pet and when suits you. We&apos;ll contact you to
          agree a time - a request is not a confirmed booking.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div className="min-w-0">
          <AppointmentRequestForm phone={phone} phoneHref={phoneHref} />
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24">
          <Card className="bg-sage-50 dark:bg-bg-secondary">
            <CardContent className="space-y-4 p-5 sm:p-6">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-text-primary">
                <CalendarClock
                  aria-hidden="true"
                  className="size-5 text-sage-600"
                />
                What happens next
              </h2>
              <ol className="space-y-3 text-sm text-text-secondary">
                <li className="flex gap-3">
                  <span
                    aria-hidden="true"
                    className="flex size-6 shrink-0 items-center justify-center rounded-full bg-sage-600 text-xs font-semibold text-white"
                  >
                    1
                  </span>
                  <span>Our team reviews your request during opening hours.</span>
                </li>
                <li className="flex gap-3">
                  <span
                    aria-hidden="true"
                    className="flex size-6 shrink-0 items-center justify-center rounded-full bg-sage-600 text-xs font-semibold text-white"
                  >
                    2
                  </span>
                  <span>
                    We call or email you using the details you provided to agree
                    a time.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span
                    aria-hidden="true"
                    className="flex size-6 shrink-0 items-center justify-center rounded-full bg-sage-600 text-xs font-semibold text-white"
                  >
                    3
                  </span>
                  <span>
                    Once agreed, we confirm the appointment and what to bring.
                  </span>
                </li>
              </ol>
              <div className="space-y-2 border-t border-border-primary pt-4 text-sm text-text-secondary">
                <p>{hoursSummary}</p>
                <Button asChild variant="brand-emergency" className="w-full">
                  <a href={phoneHref}>
                    <Phone aria-hidden="true" />
                    Call {phone}
                  </a>
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-2 p-5 text-sm text-text-secondary">
              <p className="font-semibold text-text-primary">
                New to the clinic?
              </p>
              <p>
                Send your details and any past records through the new-client
                intake.
              </p>
              <Link
                href="/intake"
                className="inline-flex min-h-11 items-center font-semibold text-brand underline-offset-4 hover:underline"
              >
                Start new-client intake
              </Link>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
