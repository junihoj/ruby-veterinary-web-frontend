"use client";

import { apiFetch } from "@/shared/api/client";

import type {
  AppointmentRequestInput,
  AppointmentRequestResult,
} from "./schemas";

export function submitAppointmentRequest(
  input: AppointmentRequestInput,
  idempotencyKey: string,
): Promise<AppointmentRequestResult> {
  return apiFetch<AppointmentRequestResult>("/api/appointment-requests", {
    method: "POST",
    json: input,
    headers: { "Idempotency-Key": idempotencyKey },
  });
}
