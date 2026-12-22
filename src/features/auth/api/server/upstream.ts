import "server-only";

import { z } from "zod";

import { AppError } from "@/shared/api/errors";
import type { TokenPair } from "@/shared/api/server/session-types";
import { upstreamRequest } from "@/shared/api/server/upstream";

export const upstreamAuthUserSchema = z.object({
  id: z.string().min(1),
  email: z.string().min(1),
  displayName: z.string().nullable(),
  kind: z.enum(["client", "staff"]),
  roles: z.array(z.string()),
  emailVerified: z.boolean(),
});

export const upstreamTokenPairSchema = z.object({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
  tokenType: z.literal("Bearer"),
  expiresIn: z.number().positive(),
});

export const upstreamLoginResponseSchema = z.object({
  tokens: upstreamTokenPairSchema,
  user: upstreamAuthUserSchema,
});

export type UpstreamLoginResponse = z.infer<typeof upstreamLoginResponseSchema>;
export type UpstreamAuthUser = z.infer<typeof upstreamAuthUserSchema>;

export interface AuthUpstreamContext {
  requestId: string;
  clientIp: string | null;
  userAgent: string | null;
}

export interface LoginUpstreamInput extends AuthUpstreamContext {
  email: string;
  password: string;
}

function invalidResponse(requestId: string, details?: unknown): AppError {
  return new AppError({
    code: "UPSTREAM_INVALID_RESPONSE",
    message:
      "The clinic service returned an unexpected response. Please try again shortly.",
    status: 503,
    requestId,
    retryAfter: 2,
    ...(details !== undefined ? { details } : {}),
  });
}

/**
 * Feature-owned Nest client for auth operations not covered by the shared
 * session core.
 */
export async function loginUpstream(
  input: LoginUpstreamInput,
): Promise<UpstreamLoginResponse> {
  const response = await upstreamRequest<unknown>({
    method: "POST",
    path: "/auth/login",
    body: { email: input.email, password: input.password },
    requestId: input.requestId,
    clientIp: input.clientIp,
    userAgent: input.userAgent,
  });
  const parsed = upstreamLoginResponseSchema.safeParse(response);
  if (!parsed.success) {
    throw invalidResponse(
      input.requestId,
      parsed.error.issues.map((issue) => ({
        field: issue.path.join("."),
        issue: issue.message,
      })),
    );
  }
  return parsed.data;
}

export async function registerUpstream(
  input: {
    email: string;
    password: string;
    displayName?: string;
    phone?: string;
  },
  context: AuthUpstreamContext,
): Promise<UpstreamAuthUser> {
  const response = await upstreamRequest<unknown>({
    method: "POST",
    path: "/auth/register",
    body: {
      email: input.email,
      password: input.password,
      ...(input.displayName ? { displayName: input.displayName } : {}),
      ...(input.phone ? { phone: input.phone } : {}),
    },
    requestId: context.requestId,
    clientIp: context.clientIp,
    userAgent: context.userAgent,
  });
  const parsed = upstreamAuthUserSchema.safeParse(response);
  if (!parsed.success) throw invalidResponse(context.requestId);
  return parsed.data;
}

export async function forgotPasswordUpstream(
  input: { email: string },
  context: AuthUpstreamContext,
): Promise<{ status: "accepted" }> {
  const response = await upstreamRequest<unknown>({
    method: "POST",
    path: "/auth/password/forgot",
    body: { email: input.email },
    requestId: context.requestId,
    clientIp: context.clientIp,
    userAgent: context.userAgent,
  });
  const parsed = z.object({ status: z.literal("accepted") }).safeParse(response);
  if (!parsed.success) throw invalidResponse(context.requestId);
  return parsed.data;
}

export async function resetPasswordUpstream(
  input: { token: string; newPassword: string },
  context: AuthUpstreamContext,
): Promise<void> {
  await upstreamRequest<null>({
    method: "POST",
    path: "/auth/password/reset",
    body: { token: input.token, newPassword: input.newPassword },
    requestId: context.requestId,
    clientIp: context.clientIp,
    userAgent: context.userAgent,
  });
}

export async function verifyEmailUpstream(
  input: { token: string },
  context: AuthUpstreamContext,
): Promise<{ status: "verified" }> {
  const response = await upstreamRequest<unknown>({
    method: "POST",
    path: "/auth/email/verify",
    body: { token: input.token },
    requestId: context.requestId,
    clientIp: context.clientIp,
    userAgent: context.userAgent,
  });
  const parsed = z.object({ status: z.literal("verified") }).safeParse(response);
  if (!parsed.success) throw invalidResponse(context.requestId);
  return parsed.data;
}

export async function resendEmailVerificationUpstream(
  context: AuthUpstreamContext & { accessToken: string },
): Promise<{ status: "accepted" }> {
  const response = await upstreamRequest<unknown>({
    method: "POST",
    path: "/auth/email/resend",
    accessToken: context.accessToken,
    requestId: context.requestId,
    clientIp: context.clientIp,
    userAgent: context.userAgent,
  });
  const parsed = z.object({ status: z.literal("accepted") }).safeParse(response);
  if (!parsed.success) throw invalidResponse(context.requestId);
  return parsed.data;
}

export type { TokenPair };
