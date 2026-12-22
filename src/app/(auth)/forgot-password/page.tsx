import type { Metadata } from "next";

import { ForgotPasswordForm } from "@/features/auth";
import { getClinicShellData } from "@/features/clinic-content/server";

export const metadata: Metadata = {
  title: "Forgot password",
};

export default async function ForgotPasswordPage() {
  const clinic = await getClinicShellData();
  return <ForgotPasswordForm phone={clinic.phone} phoneHref={clinic.phoneHref} />;
}
