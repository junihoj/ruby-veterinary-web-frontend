import Link from "next/link";
import { ArrowRight, Award } from "lucide-react";

import { Badge, Card, CardContent } from "@/shared/components";

import type { StaffProfile } from "../api/types";

export interface StaffCardProps {
  profile: StaffProfile;
}

function initials(name: string): string {
  return name
    .replace(/^Dr\.?\s+/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function bioTeaser(markdown: string | null): string | null {
  if (!markdown) return null;
  const plain = markdown
    .replace(/[#>*_`\-[\]()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!plain) return null;
  return plain.length > 170 ? `${plain.slice(0, 167)}...` : plain;
}

export function StaffCard({ profile }: StaffCardProps) {
  const photoUrl = profile.photo?.url ?? profile.photoUrl;
  const alt = profile.photo?.decorative
    ? ""
    : profile.photo?.altText || `${profile.displayName}, ${profile.title}`;
  const teaser = bioTeaser(profile.bioMd);
  const chips = [...profile.credentials, ...profile.accreditations].slice(0, 4);

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-start">
        <div className="mx-auto size-24 shrink-0 overflow-hidden rounded-full bg-bg-secondary sm:mx-0">
          {photoUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={photoUrl}
              alt={alt}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            <span
              aria-hidden="true"
              className="flex h-full w-full items-center justify-center text-xl font-semibold text-sage-700 dark:text-sage-300"
            >
              {initials(profile.displayName)}
            </span>
          )}
        </div>
        <CardContent className="flex flex-1 flex-col gap-2 p-0">
          <div>
            <h3 className="text-xl font-semibold tracking-tight text-text-primary">
              {profile.displayName}
            </h3>
            <p className="text-sm text-text-secondary">{profile.title}</p>
          </div>
          {chips.length > 0 ? (
            <ul className="flex flex-wrap gap-1.5" aria-label="Credentials">
              {chips.map((chip) => (
                <li key={chip}>
                  <Badge variant="secondary" className="gap-1">
                    <Award aria-hidden="true" className="size-3" />
                    {chip}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : null}
          {teaser ? (
            <p className="text-sm leading-relaxed text-text-secondary">
              {teaser}
            </p>
          ) : null}
          <Link
            href={`/team/${profile.slug}`}
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-brand underline-offset-4 hover:underline"
          >
            View profile <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </CardContent>
      </div>
    </Card>
  );
}
