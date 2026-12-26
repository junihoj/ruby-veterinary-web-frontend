import "server-only";

import { AppError } from "@/shared/api/errors";
import { upstreamRequest } from "@/shared/api/server/upstream";
import { z } from "zod";

import {
  intakeStatusResultSchema,
  signUploadResultSchema,
  type AppointmentRequestParsed,
  type AppointmentRequestResult,
  type IntakeStatusResult,
  type IntakeSubmissionParsed,
  type IntakeSubmissionResult,
  type SignUploadParsed,
  type SignUploadResult,
} from "../schemas";

const appointmentResultSchema = z.object({
  appointmentRequestId: z.string().min(1),
  status: z.string().min(1),
});

const intakeResultSchema = z.object({
  intakeSubmissionId: z.string().min(1),
  status: z.string().min(1),
});

export interface CareRequestContext {
  requestId: string;
  clientIp: string | null;
  userAgent: string | null;
  accessToken?: string;
}

export interface AppointmentRequestContext extends CareRequestContext {
  idempotencyKey: string;
}

export interface CareAuthenticatedContext extends CareRequestContext {
  accessToken: string;
}

function invalidUpstreamResponse(requestId: string): AppError {
  return new AppError({
    code: "UPSTREAM_INVALID_RESPONSE",
    message:
      "The clinic service returned an unexpected response. Please try again shortly.",
    status: 503,
    requestId,
    retryAfter: 2,
  });
}

export async function createAppointmentRequestUpstream(
  input: AppointmentRequestParsed,
  context: AppointmentRequestContext,
): Promise<AppointmentRequestResult> {
  const response = await upstreamRequest<unknown>({
    method: "POST",
    path: "/appointment-requests",
    body: input,
    accessToken: context.accessToken,
    clientIp: context.clientIp,
    userAgent: context.userAgent,
    requestId: context.requestId,
    idempotencyKey: context.idempotencyKey,
  });
  const parsed = appointmentResultSchema.safeParse(response);
  if (!parsed.success) {
    throw invalidUpstreamResponse(context.requestId);
  }
  return parsed.data;
}

export async function createIntakeSubmissionUpstream(
  input: IntakeSubmissionParsed,
  context: AppointmentRequestContext,
): Promise<IntakeSubmissionResult> {
  const response = await upstreamRequest<unknown>({
    method: "POST",
    path: "/clients/intake",
    body: input,
    accessToken: context.accessToken,
    clientIp: context.clientIp,
    userAgent: context.userAgent,
    requestId: context.requestId,
    idempotencyKey: context.idempotencyKey,
  });
  const parsed = intakeResultSchema.safeParse(response);
  if (!parsed.success) {
    throw invalidUpstreamResponse(context.requestId);
  }
  return parsed.data;
}

export async function signUploadUpstream(
  input: SignUploadParsed,
  context: CareAuthenticatedContext,
): Promise<SignUploadResult> {
  const response = await upstreamRequest<unknown>({
    method: "POST",
    path: "/uploads/sign",
    body: input,
    accessToken: context.accessToken,
    clientIp: context.clientIp,
    userAgent: context.userAgent,
    requestId: context.requestId,
  });
  const parsed = signUploadResultSchema.safeParse(response);
  if (!parsed.success) {
    throw invalidUpstreamResponse(context.requestId);
  }
  return parsed.data;
}

export async function getIntakeStatusUpstream(
  id: string,
  context: CareAuthenticatedContext,
): Promise<IntakeStatusResult> {
  const response = await upstreamRequest<unknown>({
    method: "GET",
    path: `/clients/intake/${encodeURIComponent(id)}/status`,
    accessToken: context.accessToken,
    clientIp: context.clientIp,
    userAgent: context.userAgent,
    requestId: context.requestId,
  });
  const parsed = intakeStatusResultSchema.safeParse(response);
  if (!parsed.success) {
    throw invalidUpstreamResponse(context.requestId);
  }
  return parsed.data;
}
