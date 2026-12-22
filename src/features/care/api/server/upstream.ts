import "server-only";

import { AppError } from "@/shared/api/errors";
import { upstreamRequest } from "@/shared/api/server/upstream";
import { z } from "zod";

import type {
  AppointmentRequestParsed,
  AppointmentRequestResult,
} from "../schemas";

const appointmentResultSchema = z.object({
  appointmentRequestId: z.string().min(1),
  status: z.string().min(1),
});

export interface AppointmentRequestContext {
  requestId: string;
  clientIp: string | null;
  userAgent: string | null;
  accessToken?: string;
  idempotencyKey: string;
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
    throw new AppError({
      code: "UPSTREAM_INVALID_RESPONSE",
      message:
        "The clinic service returned an unexpected response. Please try again shortly.",
      status: 503,
      requestId: context.requestId,
      retryAfter: 2,
    });
  }
  return parsed.data;
}
