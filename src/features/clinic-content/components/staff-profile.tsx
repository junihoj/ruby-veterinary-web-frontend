import Link from "next/link";
import { Award, CalendarClock, Phone, Stethoscope } from "lucide-react";

import { Badge, Button, Card, CardContent, MarkdownBody } from "@/shared/components";

import type { StaffProfile } from "../api/types";

export interface StaffProfileViewProps {
  profile: StaffProfile;
  phone: string;
  phoneHref: string;
  contactHref?: string;
}

export function StaffProfileView({
  profile,
  phone,
  phoneHref,
  contactHref = "/contact",
}: StaffProfileViewProps) {
  const photoUrl = profile.photo?.url ?? profile.photoUrl;
  const alt = profile.photo?.decorative
    ? ""
    : profile.photo?.altText || `${profile.displayName}, ${profile.title}`;

  return (
    <div className="space-y-8">
      <div className="grid gap-8 rounded-xl border border-border-primary bg-bg-warm p-6 sm:grid-cols-[220px_1fr] sm:p-8">
        <div className="mx-auto w-full max-w-56">
          <div className="aspect-square overflow-hidden rounded-xl bg-bg-secondary">
            {photoUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={photoUrl}
                alt={alt}
                className="h-full w-full object-cover"
              />
            ) : (
              <div
                aria-hidden="true"
                className="flex h-full w-full items-center justify-center text-4xl font-semibold text-sage-700 dark:text-sage-300"
              >
                <Stethoscope className="size-14" />
              </div>
            )}
          </div>
        </div>
        <div className="space-y-4">
          <div className="space-y-1">
            <h1 className="text-3xl font-semibold tracking-tight text-text-primary sm:text-4xl">
              {profile.displayName}
            </h1>
            <p className="text-lg text-text-secondary">
              {profile.title}
              {profile.credentials.length > 0
                ? ` · ${profile.credentials.join(", ")}`
                : ""}
            </p>
          </div>
          {profile.accreditations.length > 0 ? (
            <ul className="flex flex-wrap gap-2" aria-label="Accreditations">
              {profile.accreditations.map((item) => (
                <li key={item}>
                  <Badge variant="outline" className="gap-1.5">
                    <Award aria-hidden="true" className="size-3.5" />
                    {item}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : null}
          {profile.specialisms.length > 0 ? (
            <div className="space-y-1.5">
              <h2 className="text-sm font-semibold text-text-primary">
                Clinical interests
              </h2>
              <ul className="flex flex-wrap gap-2">
                {profile.specialisms.map((item) => (
                  <li key={item}>
                    <Badge variant="secondary">{item}</Badge>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button asChild variant="primary" size="lg">
              <Link href={contactHref}>
                <CalendarClock aria-hidden="true" />
                Book an appointment
              </Link>
            </Button>
            <a
              href={phoneHref}
              className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand underline-offset-4 hover:underline"
            >
              <Phone aria-hidden="true" className="size-4" />
              Ask for the clinic: {phone}
            </a>
          </div>
        </div>
      </div>

      {profile.bioMd ? (
        <Card>
          <CardContent className="space-y-3 p-6 sm:p-8">
            <h2 className="text-2xl font-semibold tracking-tight text-text-primary">
              About {profile.displayName}
            </h2>
            <MarkdownBody content={profile.bioMd} className="text-base" />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
