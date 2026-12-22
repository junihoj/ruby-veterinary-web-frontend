import type { components } from "@/types/api/openapi";

/** Upstream auth shapes come from the committed OpenAPI contract. */
export type TokenPair = components["schemas"]["TokenPairResponse"];
export type SessionKind = components["schemas"]["AuthUserResponse"]["kind"];

export interface SessionUser {
  id: string;
  email: string;
  displayName: string | null;
  kind: SessionKind;
  roles: string[];
  emailVerified: boolean;
}

/**
 * Server-side session record. `accessToken` / `refreshToken` exist only in
 * decrypted memory; the persisted shape (StoredSessionRecord) seals them.
 */
export interface SessionRecord {
  userId: string;
  email: string;
  displayName: string | null;
  emailVerified: boolean;
  kind: SessionKind;
  roles: string[];
  permissions: string[];
  accessToken: string;
  accessExpiresAt: number;
  refreshToken: string;
  refreshExpiresAt: number;
  createdAt: number;
  lastSeenAt: number;
}

export interface StoredSessionRecord {
  userId: string;
  email: string;
  displayName: string | null;
  emailVerified: boolean;
  kind: SessionKind;
  roles: string[];
  permissions: string[];
  sealedTokens: string;
  accessExpiresAt: number;
  refreshExpiresAt: number;
  createdAt: number;
  lastSeenAt: number;
}

export interface AccessTokenClaims {
  sub: string;
  kind: SessionKind;
  roles: string[];
  permissions: string[];
  ver?: number;
}

export interface SessionRequestContext {
  requestId: string;
  clientIp: string | null;
  userAgent: string | null;
}
