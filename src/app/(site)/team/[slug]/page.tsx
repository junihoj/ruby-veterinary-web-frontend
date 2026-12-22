import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { isNotFoundError } from "@/shared/api/errors";
import { Button, JsonLd, StatePanel } from "@/shared/components";
import { getServerEnv } from "@/shared/config/env.server";
import type { StaffProfile } from "@/features/clinic-content";
import { StaffProfileView } from "@/features/clinic-content";
import {
  getClinicShellData,
  getStaffBySlug,
} from "@/features/clinic-content/server";

export const revalidate = 60;

function bioDescription(profile: StaffProfile): string {
  const plain = profile.bioMd
    ?.replace(/[#>*_`\-[\]()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (plain) return plain.slice(0, 160);
  return `${profile.displayName} is ${profile.title} at Ruby Veterinary Clinic.`;
}

export async function generateMetadata({
  params,
}: PageProps<"/team/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  try {
    const profile = await getStaffBySlug(slug);
    return {
      title: `${profile.displayName} - ${profile.title}`,
      description: bioDescription(profile),
    };
  } catch {
    return { title: "Team profile" };
  }
}

export default async function TeamProfilePage({
  params,
}: PageProps<"/team/[slug]">) {
  const { slug } = await params;
  const clinic = await getClinicShellData();

  let profile: StaffProfile;
  try {
    profile = await getStaffBySlug(slug);
  } catch (error) {
    if (isNotFoundError(error)) notFound();
    return (
      <div className="container-clinic py-12 sm:py-16">
        <StatePanel
          title="This team profile is temporarily unavailable"
          description="Please call the clinic and our team will be glad to help."
          phone={clinic.phone}
          phoneHref={clinic.phoneHref}
          action={
            <Button asChild variant="primary">
              <Link href="/team">Back to our team</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const env = getServerEnv();
  const profileUrl = `${env.APP_ORIGIN.replace(/\/+$/, "")}/team/${profile.slug}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: profile.displayName,
    jobTitle: profile.title,
    url: profileUrl,
    worksFor: {
      "@type": "VeterinaryCare",
      name: clinic.name,
      address: clinic.address,
      telephone: clinic.mainPhone,
    },
    ...(profile.specialisms.length > 0
      ? { knowsAbout: profile.specialisms }
      : {}),
    ...(profile.photo?.url ? { image: profile.photo.url } : {}),
  };

  return (
    <div className="container-clinic space-y-6 py-10 sm:py-14">
      <JsonLd data={jsonLd} />
      <nav aria-label="Breadcrumb" className="text-sm text-text-secondary">
        <Link href="/" className="hover:text-text-primary hover:underline">
          Home
        </Link>{" "}
        /{" "}
        <Link href="/team" className="hover:text-text-primary hover:underline">
          Our team
        </Link>{" "}
        / <span className="text-text-primary">{profile.displayName}</span>
      </nav>
      <StaffProfileView
        profile={profile}
        phone={clinic.phone}
        phoneHref={clinic.phoneHref}
      />
    </div>
  );
}
