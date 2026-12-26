import type { Metadata } from "next";

import { AppointmentRequestPage } from "@/features/care";
import { getClinicShellData } from "@/features/clinic-content/server";

export const metadata: Metadata = {
  title: "Book an appointment",
  description:
    "Request an appointment for your pet at the Ruby Veterinary Clinic. A request is not a confirmed booking - our team will contact you to agree a time.",
};

export const revalidate = 60;

export default async function AppointmentsPage() {
  const clinic = await getClinicShellData();
  return (
    <div className="container-clinic py-10 sm:py-14">
      <AppointmentRequestPage
        phone={clinic.phone}
        phoneHref={clinic.phoneHref}
        hoursSummary={clinic.hoursSummary}
      />
    </div>
  );
}
