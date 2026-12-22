import type { Metadata } from "next";

import { RegisterForm } from "@/features/auth";
import { getClinicShellData } from "@/features/clinic-content/server";

export const metadata: Metadata = {
  title: "Create an account",
};

export default async function RegisterPage() {
  const clinic = await getClinicShellData();
  return <RegisterForm phone={clinic.phone} phoneHref={clinic.phoneHref} />;
}
