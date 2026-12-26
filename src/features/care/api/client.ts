"use client";

import { apiFetch } from "@/shared/api/client";

import type {
  AppointmentRequestInput,
  AppointmentRequestResult,
  IntakeStatusResult,
  IntakeSubmissionInput,
  IntakeSubmissionResult,
  SignUploadInput,
  SignUploadResult,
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

export function submitIntake(
  input: IntakeSubmissionInput,
  idempotencyKey: string,
): Promise<IntakeSubmissionResult> {
  return apiFetch<IntakeSubmissionResult>("/api/clients/intake", {
    method: "POST",
    json: input,
    headers: { "Idempotency-Key": idempotencyKey },
  });
}

export function signHistoryUpload(
  input: SignUploadInput,
): Promise<SignUploadResult> {
  return apiFetch<SignUploadResult>("/api/uploads/sign", {
    method: "POST",
    json: input,
  });
}

export function getIntakeStatus(id: string): Promise<IntakeStatusResult> {
  return apiFetch<IntakeStatusResult>(
    `/api/clients/intake/${encodeURIComponent(id)}/status`,
    { method: "GET", cache: "no-store" },
  );
}
