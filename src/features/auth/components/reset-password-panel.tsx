"use client";

import { useSearchParams } from "next/navigation";

import { ResetPasswordForm } from "./reset-password-form";

export interface ResetPasswordPanelProps {
  phone: string;
  phoneHref: string;
}

export function ResetPasswordPanel({
  phone,
  phoneHref,
}: ResetPasswordPanelProps) {
  const searchParams = useSearchParams();
  return (
    <ResetPasswordForm
      token={searchParams.get("token")}
      phone={phone}
      phoneHref={phoneHref}
    />
  );
}
