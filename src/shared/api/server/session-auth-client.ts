import "server-only";

import { z } from "zod";

import { AppError } from "@/shared/api/errors";
import type { TokenPair } from "./session-types";
import { upstreamRequest } from "./upstream";

export interface SessionAuthClient {
  refresh(input: {
    refreshToken: string;
    requestId: string;
    clientIp: string | null;
    userAgent: string | null;
  }): Promise<TokenPair>;
  logout(input: {
    refreshToken: string;
    accessToken: string | null;
    requestId: string;
    clientIp: string | null;
    userAgent: string | null;
  }): Promise<void>;
}

const tokenPairSchema = z.object({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
  tokenType: z.literal("Bearer"),
  expiresIn: z.number().positive(),
});

/** Nest /auth/refresh and /auth/logout used by the BFF session core. */
export class HttpSessionAuthClient implements SessionAuthClient {
  async refresh(input: {
    refreshToken: string;
    requestId: string;
    clientIp: string | null;
    userAgent: string | null;
  }): Promise<TokenPair> {
    const response = await upstreamRequest<unknown>({
      method: "POST",
      path: "/auth/refresh",
      body: { refreshToken: input.refreshToken },
      requestId: input.requestId,
      clientIp: input.clientIp,
      userAgent: input.userAgent,
    });
    // Nest /auth/refresh returns AuthTokensDto: `{ tokens, user }`.
    const parsed = z.object({ tokens: tokenPairSchema }).safeParse(response);
    if (!parsed.success) {
      throw new AppError({
        code: "UPSTREAM_INVALID_RESPONSE",
        message:
          "The clinic service returned an unexpected response. Please sign in again.",
        status: 503,
        requestId: input.requestId,
        retryAfter: 2,
      });
    }
    return parsed.data.tokens;
  }

  async logout(input: {
    refreshToken: string;
    accessToken: string | null;
    requestId: string;
    clientIp: string | null;
    userAgent: string | null;
  }): Promise<void> {
    await upstreamRequest<null>({
      method: "POST",
      path: "/auth/logout",
      body: { refreshToken: input.refreshToken },
      accessToken: input.accessToken ?? undefined,
      requestId: input.requestId,
      clientIp: input.clientIp,
      userAgent: input.userAgent,
      timeoutMs: 2_000,
    });
  }
}
