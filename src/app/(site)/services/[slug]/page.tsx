import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarClock, Phone } from "lucide-react";

import { isNotFoundError } from "@/shared/api/errors";
import {
  ClinicHoursChip,
  Button,
  Card,
  CardContent,
  MarkdownBody,
  StatePanel,
} from "@/shared/components";
import { formatBaselinePrice } from "@/shared/lib/format-money";
import type { ServiceDetail } from "@/features/clinic-content";
import {
  getClinicShellData,
  getServiceBySlug,
} from "@/features/clinic-content/server";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: PageProps<"/services/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  try {
    const service = await getServiceBySlug(slug);
    return {
      title: service.name,
      description: service.summary,
    };
  } catch {
    return { title: "Service" };
  }
}

export default async function ServiceDetailPage({
  params,
}: PageProps<"/services/[slug]">) {
  const { slug } = await params;
  const clinic = await getClinicShellData();

  let service: ServiceDetail;
  try {
    service = await getServiceBySlug(slug);
  } catch (error) {
    if (isNotFoundError(error)) notFound();
    return (
      <div className="container-clinic py-12 sm:py-16">
        <StatePanel
          title="This service page is temporarily unavailable"
          description="Please call the clinic and we will help you find the right care for your pet."
          phone={clinic.phone}
          phoneHref={clinic.phoneHref}
          action={
            <Button asChild variant="primary">
              <Link href="/services">Back to all services</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const imageUrl = service.image?.url;
  const alt = service.image?.decorative
    ? ""
    : service.image?.altText || service.name;

  return (
    <div className="container-clinic space-y-8 py-10 sm:py-14">
      <nav aria-label="Breadcrumb" className="text-sm text-text-secondary">
        <Link href="/" className="hover:text-text-primary hover:underline">
          Home
        </Link>{" "}
        /{" "}
        <Link href="/services" className="hover:text-text-primary hover:underline">
          Services
        </Link>{" "}
        / <span className="text-text-primary">{service.name}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
        <article className="space-y-6">
          <div className="space-y-3">
            <h1 className="text-3xl font-semibold tracking-tight text-text-primary sm:text-4xl">
              {service.name}
            </h1>
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-full bg-sage-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-sage-700 dark:bg-sage-900/40 dark:text-sage-300">
                {service.category}
              </span>
              <ClinicHoursChip status={clinic.hoursStatus} />
            </div>
          </div>

          <div className="rounded-xl bg-sage-50 p-5 dark:bg-bg-secondary">
            <p className="text-2xl font-semibold text-sage-800 dark:text-sage-300">
              From {formatBaselinePrice(service.baselinePrice, service.currency)}
            </p>
            <p className="mt-1 text-sm text-text-secondary">
              Baseline price - final quote confirmed at your consult.
            </p>
          </div>

          {imageUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={imageUrl}
              alt={alt}
              className="h-auto w-full rounded-xl border border-border-primary object-cover"
            />
          ) : null}

          {service.descriptionMd ? (
            <MarkdownBody content={service.descriptionMd} />
          ) : (
            <p className="text-base leading-relaxed text-text-primary">
              {service.summary}
            </p>
          )}

          {service.requiresAppointment ? (
            <Card>
              <CardContent className="p-5 text-sm text-text-secondary">
                This service is provided by appointment so our team can plan
                enough time for your pet.
              </CardContent>
            </Card>
          ) : null}
        </article>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Card>
            <CardContent className="space-y-4 p-6">
              <div className="space-y-1">
                <h2 className="text-xl font-semibold text-text-primary">
                  Book this service
                </h2>
                <p className="text-sm text-text-secondary">
                  Send a request and our team will contact you, or call us
                  directly.
                </p>
              </div>
              <Button asChild variant="primary" size="lg" className="w-full">
                <Link href="/contact#appointment-request">
                  <CalendarClock aria-hidden="true" />
                  Book appointment
                </Link>
              </Button>
              <Button asChild variant="brand-emergency" className="w-full">
                <a href={clinic.phoneHref}>
                  <Phone aria-hidden="true" />
                  Call {clinic.phone}
                </a>
              </Button>
              <div className="border-t border-border-primary pt-4 text-sm text-text-secondary">
                <p className="flex items-start gap-2">
                  <Phone aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  <span>
                    Questions? Call the clinic and ask about {service.name}. Our
                    team is happy to help.
                  </span>
                </p>
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
