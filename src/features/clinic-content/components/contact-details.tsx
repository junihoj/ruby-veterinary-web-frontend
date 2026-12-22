import Link from "next/link";
import {
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
} from "lucide-react";

import { Button, Card, CardContent, ClinicHoursChip } from "@/shared/components";
import type { ClinicShellData } from "@/shared/config/clinic-shell";
import type { ClinicContact } from "../api/types";

export interface ContactDetailsProps {
  contact: ClinicContact | null;
  clinic: ClinicShellData;
}

export function ContactDetails({ contact, clinic }: ContactDetailsProps) {
  const address = contact
    ? [
        contact.address.line1,
        contact.address.line2,
        contact.address.city,
        contact.address.region,
        contact.address.postalCode,
        contact.address.country,
      ]
        .filter((part): part is string => Boolean(part && part.trim()))
        .join(", ")
    : clinic.address;
  const emergencyPhone = contact?.emergencyPhone || clinic.phone;
  const mainPhone = contact?.mainPhone || clinic.mainPhone;
  const email = contact?.email ?? clinic.email;
  const socialEntries = Object.entries(contact?.socialLinks ?? {}).filter(
    (entry): entry is [string, string] =>
      typeof entry[1] === "string" && entry[1].trim().length > 0,
  );

  return (
    <div className="space-y-8">
      <section className="rounded-xl border-l-4 border-l-brand bg-ruby-50 p-6 sm:p-8 dark:bg-bg-secondary">
        <div className="space-y-3">
          <h1 className="text-3xl font-semibold tracking-tight text-text-primary sm:text-4xl">
            Contact the clinic
          </h1>
          <a
            href={`tel:${emergencyPhone.replace(/[^\d+]/g, "")}`}
            className="inline-flex items-center gap-3 text-2xl font-semibold text-brand underline-offset-4 hover:underline sm:text-3xl"
          >
            <Phone aria-hidden="true" className="size-7 shrink-0" />
            Emergency: {emergencyPhone}
          </a>
          <p className="max-w-2xl text-sm leading-relaxed text-text-secondary">
            If your pet has a life-threatening emergency, call the emergency
            line now or go to the nearest emergency veterinary hospital. Outside
            opening hours, call and follow the recorded emergency instruction.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <ClinicHoursChip status={clinic.hoursStatus} />
            <span className="inline-flex items-center gap-1.5 text-sm text-text-secondary">
              <MapPin aria-hidden="true" className="size-4" />
              {address}
            </span>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardContent className="space-y-4 p-6">
            <h2 className="text-xl font-semibold text-text-primary">
              Ways to reach us
            </h2>
            <ul className="space-y-3 text-sm">
              <li className="flex items-start gap-3">
                <Phone
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-sage-600"
                />
                <div>
                  <p className="font-medium text-text-primary">Main line</p>
                  <a
                    href={`tel:${mainPhone.replace(/[^\d+]/g, "")}`}
                    className="font-semibold text-brand underline-offset-4 hover:underline"
                  >
                    {mainPhone}
                  </a>
                </div>
              </li>
              {email ? (
                <li className="flex items-start gap-3">
                  <Mail
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-sage-600"
                  />
                  <div>
                    <p className="font-medium text-text-primary">Email</p>
                    <a
                      href={`mailto:${email}`}
                      className="break-all text-brand underline-offset-4 hover:underline"
                    >
                      {email}
                    </a>
                  </div>
                </li>
              ) : null}
              {contact?.whatsappDisplay ? (
                <li className="flex items-start gap-3">
                  <MessageCircle
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-sage-600"
                  />
                  <div>
                    <p className="font-medium text-text-primary">WhatsApp</p>
                    <p className="text-text-secondary">
                      {contact.whatsappDisplay}
                    </p>
                  </div>
                </li>
              ) : null}
              <li className="flex items-start gap-3">
                <MapPin
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-sage-600"
                />
                <div className="space-y-1">
                  <p className="font-medium text-text-primary">Address</p>
                  <p className="text-text-secondary">{address}</p>
                  {contact?.mapUrl ? (
                    <Button asChild variant="secondary" size="sm">
                      <a
                        href={contact.mapUrl}
                        target="_blank"
                        rel="noreferrer noopener"
                      >
                        <Navigation aria-hidden="true" />
                        Get directions
                      </a>
                    </Button>
                  ) : null}
                </div>
              </li>
            </ul>
            {socialEntries.length > 0 ? (
              <div className="space-y-1.5 border-t border-border-primary pt-4">
                <p className="text-sm font-medium text-text-primary">Follow us</p>
                <ul className="flex flex-wrap gap-3 text-sm">
                  {socialEntries.map(([network, href]) => (
                    <li key={network}>
                      <a
                        href={href}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="capitalize text-brand underline-offset-4 hover:underline"
                      >
                        {network}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4 p-6">
            <div className="flex items-center gap-2">
              <Clock aria-hidden="true" className="size-5 text-sage-600" />
              <h2 className="text-xl font-semibold text-text-primary">
                Hours
              </h2>
            </div>
            <p className="text-sm text-text-secondary">
              {clinic.hoursSummary}
            </p>
            <p className="text-sm text-text-secondary">
              Need an appointment? Use the{" "}
              <Link
                href="#appointment-request"
                className="font-semibold text-brand underline-offset-4 hover:underline"
              >
                request form below
              </Link>{" "}
              or call us during opening hours.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
