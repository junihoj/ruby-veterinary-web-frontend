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

export interface LoginUpstreamInput {
  email: string;
  password: string;
  requestId: string;
  clientIp: string | null;
  userAgent: string | null;
}

/**
 * Feature-owned Nest client for auth operations not covered by the shared
 * session core (login today; register/password flows arrive in Phase 1).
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
    throw new AppError({
      code: "UPSTREAM_INVALID_RESPONSE",
      message:
        "The clinic service returned an unexpected response. Please try again shortly.",
      status: 503,
      requestId: input.requestId,
      retryAfter: 2,
      details: parsed.error.issues.map((issue) => ({
        field: issue.path.join("."),
        issue: issue.message,
      })),
    });
  }
  return parsed.data;
}

export type { TokenPair };
