import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  Clock,
  HeartPulse,
  MapPin,
  Phone,
  ShieldCheck,
} from "lucide-react";

import {
  ServiceCard,
  StaffCard,
  ClinicHoursTable,
} from "@/features/clinic-content";
import {
  getClinicShellData,
  getServices,
  getStaff,
} from "@/features/clinic-content/server";
import {
  ArticleCard,
  NewsletterForm,
} from "@/features/publishing";
import { getLatestArticles } from "@/features/publishing/server";
import { Button, Card, CardContent, ClinicHoursChip } from "@/shared/components";

export const revalidate = 60;

const WHY_CARDS = [
  {
    title: "Calm, experienced care",
    description:
      "A steady team for routine visits, senior pets and the moments that feel scary.",
    icon: HeartPulse,
  },
  {
    title: "Transparent baseline pricing",
    description:
      "See starting prices on our services before you book. Final quotes are confirmed at your consult.",
    icon: ShieldCheck,
  },
  {
    title: "A real person on the phone",
    description:
      "Call the clinic and speak to our team. For life-threatening emergencies, call now for guidance.",
    icon: Phone,
  },
] as const;

export default async function HomePage() {
  const [clinic, servicesResult, staffResult, articlesResult] =
    await Promise.all([
      getClinicShellData(),
      getServices().then(
        (data) => ({ ok: true as const, data }),
        () => ({ ok: false as const, data: [] }),
      ),
      getStaff().then(
        (data) => ({ ok: true as const, data }),
        () => ({ ok: false as const, data: [] }),
      ),
      getLatestArticles(3).then(
        (data) => ({ ok: true as const, data }),
        () => ({ ok: false as const, data: [] }),
      ),
    ]);

  const services = servicesResult.data.slice(0, 6);
  const staff = staffResult.data.slice(0, 4);
  const articles = articlesResult.data;

  return (
    <>
      <section className="bg-bg-warm py-12 sm:py-16">
        <div className="container-clinic grid items-start gap-8 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="space-y-5">
            <p className="text-sm font-semibold uppercase tracking-wider text-ruby-700 dark:text-ruby-400">
              {clinic.name} · {clinic.address}
            </p>
            <h1 className="max-w-2xl text-4xl font-semibold leading-tight tracking-tight text-text-primary sm:text-5xl">
              Expert care for the animals you love
            </h1>
            <p className="max-w-xl text-lg leading-relaxed text-text-secondary">
              A calm, experienced team - and a real person on the phone when it
              matters. Preventive care, diagnostics and everyday treatment from
              our local clinic.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Button asChild variant="brand-emergency" size="emergency">
                <a href={clinic.phoneHref}>
                  <Phone aria-hidden="true" />
                  Call now - {clinic.phone}
                </a>
              </Button>
              <Button asChild variant="primary" size="lg">
                <Link href="/contact#appointment-request">
                  <CalendarClock aria-hidden="true" />
                  Book appointment
                </Link>
              </Button>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {["Same-week appointments", "Emergency guidance by phone", "Transparent baseline pricing"].map(
                (item) => (
                  <span
                    key={item}
                    className="rounded-full bg-sage-50 px-3 py-1 text-xs font-medium text-sage-700 dark:bg-sage-900/40 dark:text-sage-300"
                  >
                    {item}
                  </span>
                ),
              )}
            </div>
          </div>

          <aside
            aria-label="Clinic hours and contact"
            className="space-y-4 rounded-xl border border-border-primary bg-bg-elevated p-6 shadow-md"
          >
            <div className="space-y-2">
              <h2 className="text-xl font-semibold text-text-primary">
                Visit the clinic
              </h2>
              <ClinicHoursChip status={clinic.hoursStatus} />
            </div>
            <dl className="space-y-3 text-sm">
              <div className="flex gap-3">
                <dt className="sr-only">Address</dt>
                <MapPin
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-text-secondary"
                />
                <dd className="text-text-primary">{clinic.address}</dd>
              </div>
              <div className="flex gap-3">
                <dt className="sr-only">Emergency phone</dt>
                <Phone
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-text-secondary"
                />
                <dd>
                  <a
                    href={clinic.phoneHref}
                    className="font-semibold text-brand underline-offset-4 hover:underline"
                  >
                    {clinic.phone}
                  </a>
                </dd>
              </div>
              <div className="flex gap-3">
                <dt className="sr-only">Opening hours</dt>
                <Clock
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-text-secondary"
                />
                <dd className="text-text-secondary">{clinic.hoursSummary}</dd>
              </div>
            </dl>
            <Button asChild variant="secondary" className="w-full">
              <Link href="/contact">Contact &amp; directions</Link>
            </Button>
          </aside>
        </div>
      </section>

      <section className="border-t border-border-primary bg-bg-primary py-12">
        <div className="container-clinic grid gap-6 sm:grid-cols-3">
          {WHY_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.title} className="space-y-2">
                <span className="inline-flex size-10 items-center justify-center rounded-full bg-sage-50 text-sage-700 dark:bg-sage-900/40 dark:text-sage-300">
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <h2 className="text-lg font-semibold text-text-primary">
                  {card.title}
                </h2>
                <p className="text-sm leading-relaxed text-text-secondary">
                  {card.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="bg-bg-warm py-12 sm:py-16">
        <div className="container-clinic grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="space-y-5">
            <div className="space-y-1">
              <h2 className="text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
                Hours &amp; location
              </h2>
              <p className="text-sm text-text-secondary">
                {clinic.address}
              </p>
            </div>
            <ClinicHoursTable rows={clinic.hoursRows} />
          </div>
          <div className="space-y-4 rounded-xl border border-border-primary bg-bg-elevated p-6">
            <div className="space-y-1">
              <h2 className="text-xl font-semibold text-text-primary">
                Need us now?
              </h2>
              <p className="text-sm leading-relaxed text-text-secondary">
                If your pet has a life-threatening emergency, call the clinic
                now. Outside opening hours, call and follow the emergency
                instruction.
              </p>
            </div>
            <Button asChild variant="brand-emergency" size="lg">
              <a href={clinic.phoneHref}>
                <Phone aria-hidden="true" />
                Call now - {clinic.phone}
              </a>
            </Button>
            <div className="space-y-2 rounded-lg bg-info-bg p-4 text-sm text-info">
              <p className="font-medium">Outside these hours</p>
              <p>
                Call the clinic and listen for the emergency instruction, or go
                straight to the nearest emergency veterinary hospital.
              </p>
            </div>
            <a
              href={`https://maps.google.com/?q=${encodeURIComponent(clinic.address)}`}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand underline-offset-4 hover:underline"
            >
              <MapPin aria-hidden="true" className="size-4" />
              Open directions
            </a>
          </div>
        </div>
      </section>

      <section className="bg-bg-primary py-12 sm:py-16">
        <div className="container-clinic space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
                How we care for your pet
              </h2>
              <p className="text-sm text-text-secondary">
                Clear baseline pricing, honest guidance, and no surprises.
              </p>
            </div>
            <Link
              href="/services"
              className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-brand underline-offset-4 hover:underline"
            >
              View all services <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
          {services.length > 0 ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {services.map((service) => (
                <ServiceCard
                  key={service.id}
                  service={service}
                  phoneHref={clinic.phoneHref}
                  phoneLabel={clinic.phone}
                />
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="p-6 text-sm text-text-secondary">
                {servicesResult.ok
                  ? "Our service list is being updated. Call the clinic and we will help you find the right care."
                  : "Our services list is temporarily unavailable. Please call the clinic and we will help you find the right care."}{" "}
                <a
                  href={clinic.phoneHref}
                  className="font-semibold text-brand underline-offset-4 hover:underline"
                >
                  Call {clinic.phone}
                </a>
              </CardContent>
            </Card>
          )}
        </div>
      </section>

      <section className="bg-bg-warm py-12 sm:py-16">
        <div className="container-clinic space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
                The people who care for your pet
              </h2>
              <p className="text-sm text-text-secondary">
                Licensed, accredited, and happy to answer your questions.
              </p>
            </div>
            <Link
              href="/team"
              className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-brand underline-offset-4 hover:underline"
            >
              Meet the full team <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
          {staff.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2">
              {staff.map((profile) => (
                <StaffCard key={profile.id} profile={profile} />
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="p-6 text-sm text-text-secondary">
                {staffResult.ok
                  ? "Team profiles are coming soon. Call the clinic and our team will be glad to help."
                  : "Team profiles are temporarily unavailable. Please call the clinic and our team will be glad to help."}{" "}
                <a
                  href={clinic.phoneHref}
                  className="font-semibold text-brand underline-offset-4 hover:underline"
                >
                  Call {clinic.phone}
                </a>
              </CardContent>
            </Card>
          )}
        </div>
      </section>

      <section className="bg-bg-primary py-12 sm:py-16">
        <div className="container-clinic space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
                Latest from the clinic blog
              </h2>
              <p className="text-sm text-text-secondary">
                Practical pet care advice from our veterinarians and nurses.
              </p>
            </div>
            <Link
              href="/blog"
              className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-brand underline-offset-4 hover:underline"
            >
              Visit the blog <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
          {articles.length > 0 ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {articles.map((article) => (
                <ArticleCard key={article.id} article={article} />
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="p-6 text-sm text-text-secondary">
                {articlesResult.ok
                  ? "New clinic articles are on the way. In the meantime, call us with any pet care question."
                  : "The blog is temporarily unavailable. Please call the clinic with any pet care question."}{" "}
                <a
                  href={clinic.phoneHref}
                  className="font-semibold text-brand underline-offset-4 hover:underline"
                >
                  Call {clinic.phone}
                </a>
              </CardContent>
            </Card>
          )}
        </div>
      </section>

      <section className="border-t border-border-primary bg-bg-warm py-12 sm:py-16">
        <div className="container-clinic mx-auto max-w-md">
          <NewsletterForm
            source="homepage"
            phone={clinic.phone}
            phoneHref={clinic.phoneHref}
          />
        </div>
      </section>
    </>
  );
}
