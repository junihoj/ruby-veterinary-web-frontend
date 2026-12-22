import type { Metadata } from "next";

import { getClinicShellData } from "@/features/clinic-content/server";

export const metadata: Metadata = {
  title: "Privacy policy",
  description:
    "How Ruby Veterinary Clinic handles your personal information and essential cookies.",
};

export const revalidate = 60;

export default async function PrivacyPage() {
  const clinic = await getClinicShellData();

  return (
    <div className="container-clinic max-w-3xl space-y-6 py-10 sm:py-14">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight text-text-primary sm:text-4xl">
          Privacy policy
        </h1>
        <p className="text-sm text-text-secondary">
          How {clinic.name} handles your information and essential cookies.
        </p>
      </div>

      <div className="space-y-6 text-base leading-relaxed text-text-primary">
        <section className="space-y-2">
          <h2 className="text-2xl font-semibold tracking-tight">
            Who we are
          </h2>
          <p>
            {clinic.name} provides veterinary care from {clinic.address}. For
            privacy questions or requests, call{" "}
            <a
              href={clinic.phoneHref}
              className="font-medium text-brand underline underline-offset-4"
            >
              {clinic.phone}
            </a>{" "}
            or email{" "}
            <a
              href={`mailto:${clinic.email}`}
              className="font-medium text-brand underline underline-offset-4"
            >
              {clinic.email}
            </a>
            .
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-2xl font-semibold tracking-tight">
            Information we collect
          </h2>
          <ul className="list-disc space-y-1 pl-6 text-text-secondary">
            <li>Account details such as your name, email address and phone number.</li>
            <li>
              Appointment, intake and contact details you submit, including
              information about your pet and your reason for contacting us.
            </li>
            <li>
              Order, prescription and subscription details needed to fulfil
              products and services you request.
            </li>
            <li>
              Newsletter email address when you choose to subscribe and confirm
              your subscription.
            </li>
            <li>
              Technical information needed to keep the service secure, such as
              request logs, IP address and session identifiers.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-2xl font-semibold tracking-tight">
            How we use information
          </h2>
          <p>
            We use your information to arrange and deliver care, process orders,
            respond to appointment requests, manage your account, confirm
            newsletter subscriptions, protect the service from abuse, and meet
            our legal and veterinary record-keeping obligations. We do not sell
            your personal information or use it for third-party advertising.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-2xl font-semibold tracking-tight">
            Sharing and service providers
          </h2>
          <p>
            We share only what is needed with trusted providers that help us run
            the clinic, such as hosting, storage, email delivery and payment
            processing. Payment card details are handled by our hosted payment
            provider and never stored on this website. We may disclose
            information where required by law or to protect the safety of a
            person or animal.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-2xl font-semibold tracking-tight">
            Retention and security
          </h2>
          <p>
            We keep information for as long as needed to provide care and meet
            legal, tax and clinical record requirements. We use access controls,
            encryption in transit, encrypted session tokens at rest and
            role-based staff access to protect it.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-2xl font-semibold tracking-tight">
            Your rights
          </h2>
          <p>
            You can ask to access, correct, export or delete your personal
            information, or object to certain processing. Signed-in clients can
            request a data export or account deletion from the account security
            page. You can also contact us using the details above. We may need
            to verify your identity before acting on a request, and clinical
            records may need to be retained where law requires.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-2xl font-semibold tracking-tight">
            Cookies and session storage
          </h2>
          <p>
            This site uses only essential cookies needed to operate. We do not
            use analytics, advertising or third-party tracking cookies.
          </p>
          <ul className="list-disc space-y-1 pl-6 text-text-secondary">
            <li>
              A secure session cookie keeps you signed in to your account. It is
              HTTP-only, expires after your session lifetime, and is cleared when
              you sign out.
            </li>
            <li>
              If you use the clinic chat widget, it sets a chat session cookie so
              the conversation can continue.
            </li>
          </ul>
          <p>
            Because these cookies are essential to the service you request, no
            optional cookie consent is required. You can clear cookies in your
            browser at any time, though you will be signed out.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-2xl font-semibold tracking-tight">
            Newsletter
          </h2>
          <p>
            Newsletter subscriptions use double opt-in: you receive a
            confirmation email before being added. Every newsletter includes an
            unsubscribe link, and unsubscribing stops marketing email while
            keeping essential service messages available.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-2xl font-semibold tracking-tight">
            Changes to this policy
          </h2>
          <p>
            We may update this policy when our services or legal obligations
            change. The latest version will always be available on this page.
          </p>
        </section>
      </div>
    </div>
  );
}
