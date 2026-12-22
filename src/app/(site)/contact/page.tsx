import type { Metadata } from "next";
import { AlertCircle, Clock } from "lucide-react";

import { AppointmentRequestForm } from "@/features/care";
import {
  CareDocumentsList,
  ClinicHoursTable,
  ContactDetails,
} from "@/features/clinic-content";
import type {
  ClinicContact,
  ClinicDocumentSummary,
} from "@/features/clinic-content";
import {
  getClinicContact,
  getClinicShellData,
  getDocuments,
} from "@/features/clinic-content/server";
import { Card, CardContent } from "@/shared/components";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Call the Ruby Veterinary Clinic emergency line, find our address, opening hours and request an appointment.",
};

export const revalidate = 60;

export default async function ContactPage() {
  const clinic = await getClinicShellData();
  const [contactResult, documentsResult] = await Promise.all([
    getClinicContact().then(
      (contact): { ok: true; data: ClinicContact } => ({ ok: true, data: contact }),
      () => ({ ok: false as const, data: null }),
    ),
    getDocuments().then(
      (documents): { ok: true; data: ClinicDocumentSummary[] } => ({
        ok: true,
        data: documents,
      }),
      () => ({ ok: false as const, data: [] }),
    ),
  ]);

  return (
    <div className="container-clinic space-y-8 py-10 sm:py-14">
      <ContactDetails
        contact={contactResult.data}
        clinic={clinic}
      />
      {!contactResult.ok ? (
        <p
          role="status"
          className="flex items-center gap-2 rounded-md border border-warning-border bg-warning-bg px-4 py-3 text-sm text-warning"
        >
          <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
          Some live contact details could not load. Please call {clinic.phone} for
          the latest information.
        </p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardContent className="space-y-4 p-6 sm:p-8">
            <div className="flex items-center gap-2">
              <Clock aria-hidden="true" className="size-5 text-sage-600" />
              <h2 className="text-2xl font-semibold tracking-tight text-text-primary">
                Opening hours
              </h2>
            </div>
            <ClinicHoursTable rows={clinic.hoursRows} />
            <p className="text-sm text-text-secondary">
              Holiday and exception hours override these times. If you are
              unsure, call the clinic before visiting.
            </p>
          </CardContent>
        </Card>
        <div className="space-y-6">
          {documentsResult.ok ? (
            <CareDocumentsList
              documents={documentsResult.data}
              phone={clinic.phone}
              phoneHref={clinic.phoneHref}
            />
          ) : (
            <Card>
              <CardContent className="p-6 text-sm text-text-secondary">
                Care documents are temporarily unavailable. Call{" "}
                <a
                  href={clinic.phoneHref}
                  className="font-semibold text-brand underline-offset-4 hover:underline"
                >
                  {clinic.phone}
                </a>{" "}
                and we will send what you need.
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <AppointmentRequestForm
        phone={clinic.phone}
        phoneHref={clinic.phoneHref}
      />
    </div>
  );
}
