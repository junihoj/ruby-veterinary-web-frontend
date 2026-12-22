import "server-only";

import { randomBytes } from "node:crypto";

import { AppError, ERROR_CODES } from "@/shared/api/errors";
import type { SessionAuthClient } from "./session-auth-client";
import type { SessionCryptor } from "./session-crypto";
import type { SessionStore } from "./session-store";
import type {
  AccessTokenClaims,
  SessionKind,
  SessionRecord,
  SessionRequestContext,
  SessionUser,
  StoredSessionRecord,
  TokenPair,
} from "./session-types";

export interface SessionServiceDeps {
  store: SessionStore;
  cryptor: SessionCryptor;
  authClient: SessionAuthClient;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  sessionTtlSeconds?: number;
  refreshSkewMs?: number;
  lockTtlMs?: number;
  waitTimeoutMs?: number;
  pollIntervalMs?: number;
  generateSessionId?: () => string;
}

export interface AuthSessionContext {
  sessionId: string;
  session: SessionRecord;
}

function decodeBase64UrlJson(segment: string): unknown {
  return JSON.parse(Buffer.from(segment, "base64url").toString("utf8"));
}

/** Decode access-token claims received over the server-to-server TLS call. */
export function decodeAccessTokenClaims(token: string): AccessTokenClaims {
  const parts = token.split(".");
  if (parts.length !== 3 || !parts[1]) {
    throw new AppError({
      code: "UPSTREAM_INVALID_RESPONSE",
      message: "The clinic service returned an invalid token. Please sign in again.",
      status: 503,
    });
  }
  let payload: unknown;
  try {
    payload = decodeBase64UrlJson(parts[1]);
  } catch (cause) {
    throw new AppError({
      code: "UPSTREAM_INVALID_RESPONSE",
      message: "The clinic service returned an invalid token. Please sign in again.",
      status: 503,
      cause,
    });
  }
  if (payload === null || typeof payload !== "object") {
    throw new AppError({
      code: "UPSTREAM_INVALID_RESPONSE",
      message: "The clinic service returned an invalid token. Please sign in again.",
      status: 503,
    });
  }
  const record = payload as Record<string, unknown>;
  const kind = record.kind;
  if (
    typeof record.sub !== "string" ||
    (kind !== "client" && kind !== "staff") ||
    !Array.isArray(record.roles) ||
    !record.roles.every((role) => typeof role === "string") ||
    !Array.isArray(record.permissions) ||
    !record.permissions.every((permission) => typeof permission === "string")
  ) {
    throw new AppError({
      code: "UPSTREAM_INVALID_RESPONSE",
      message: "The clinic service returned an invalid token. Please sign in again.",
      status: 503,
    });
  }
  return {
    sub: record.sub,
    kind: kind as SessionKind,
    roles: record.roles as string[],
    permissions: record.permissions as string[],
    ...(typeof record.ver === "number" ? { ver: record.ver } : {}),
  };
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Owns the Redis-backed opaque session lifecycle:
 * - 256-bit opaque session ID cookie value (hash stored as Redis key)
 * - encrypted tokens at rest
 * - single-flight refresh via per-session SET NX PX lock + short polling
 * - lock timeout returns retryable 503; invalid refresh returns 401 and clears
 */
export class SessionService {
  private readonly store: SessionStore;
  private readonly cryptor: SessionCryptor;
  private readonly authClient: SessionAuthClient;
  private readonly now: () => number;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly sessionTtlSeconds: number;
  private readonly refreshSkewMs: number;
  private readonly lockTtlMs: number;
  private readonly waitTimeoutMs: number;
  private readonly pollIntervalMs: number;
  private readonly generateSessionId: () => string;

  constructor(deps: SessionServiceDeps) {
    this.store = deps.store;
    this.cryptor = deps.cryptor;
    this.authClient = deps.authClient;
    this.now = deps.now ?? Date.now;
    this.sleep = deps.sleep ?? defaultSleep;
    this.sessionTtlSeconds = deps.sessionTtlSeconds ?? 2_592_000;
    this.refreshSkewMs = deps.refreshSkewMs ?? 60_000;
    this.lockTtlMs = deps.lockTtlMs ?? 10_000;
    this.waitTimeoutMs = deps.waitTimeoutMs ?? 3_000;
    this.pollIntervalMs = deps.pollIntervalMs ?? 50;
    this.generateSessionId =
      deps.generateSessionId ?? (() => randomBytes(32).toString("base64url"));
  }

  async createSession(
    input: { tokens: TokenPair; user: SessionUser },
    context: SessionRequestContext,
  ): Promise<AuthSessionContext> {
    const claims = decodeAccessTokenClaims(input.tokens.accessToken);
    const now = this.now();
    const user = input.user;
    const session: SessionRecord = {
      userId: user.id || claims.sub,
      email: user.email,
      displayName: user.displayName,
      emailVerified: user.emailVerified,
      kind: claims.kind,
      roles: claims.roles.length > 0 ? claims.roles : user.roles,
      permissions: claims.permissions,
      accessToken: input.tokens.accessToken,
      accessExpiresAt: now + input.tokens.expiresIn * 1000,
      refreshToken: input.tokens.refreshToken,
      refreshExpiresAt: now + this.sessionTtlSeconds * 1000,
      createdAt: now,
      lastSeenAt: now,
    };
    const sessionId = this.generateSessionId();
    await this.store.set(
      sessionId,
      this.sealRecord(session),
      this.sessionTtlSeconds,
    );
    void context;
    return { sessionId, session };
  }

  /**
   * Resolve a session by opaque ID. Refreshes when the access token expires
   * within the skew window, or unconditionally when `forceRefresh` is set.
   */
  async getSession(
    sessionId: string,
    context: SessionRequestContext,
    options: { forceRefresh?: boolean } = {},
  ): Promise<SessionRecord | null> {
    const stored = await this.store.get(sessionId);
    if (!stored) return null;

    let session: SessionRecord;
    try {
      session = this.openRecord(stored);
    } catch (error) {
      await this.store.delete(sessionId).catch(() => undefined);
      if (error instanceof AppError && error.status === 401) throw error;
      throw error;
    }

    const now = this.now();
    if (session.refreshExpiresAt <= now) {
      await this.store.delete(sessionId);
      return null;
    }

    const needsRefresh = session.accessExpiresAt - now <= this.refreshSkewMs;
    const forceRefresh = Boolean(options.forceRefresh);

    if (!needsRefresh && !forceRefresh) {
      await this.touchLastSeen(sessionId, session, now);
      return session;
    }

    return this.refreshWithLock(sessionId, session, context, {
      forceRefresh,
    });
  }

  private async refreshWithLock(
    sessionId: string,
    initialSession: SessionRecord,
    context: SessionRequestContext,
    options: { forceRefresh: boolean },
  ): Promise<SessionRecord> {
    const initialAccessExpiresAt = initialSession.accessExpiresAt;
    const deadline = this.now() + this.waitTimeoutMs;

    for (;;) {
      const lockToken = await this.store.acquireRefreshLock(
        sessionId,
        this.lockTtlMs,
      );

      if (lockToken) {
        try {
          const stored = await this.store.get(sessionId);
          if (!stored) {
            throw AppError.unauthenticated(
              "Your session has ended. Please sign in again.",
              ERROR_CODES.SESSION_EXPIRED,
              context.requestId,
            );
          }
          const latest = this.openRecord(stored);
          if (this.isFreshEnough(latest, initialAccessExpiresAt, options.forceRefresh)) {
            return latest;
          }

          let tokens: TokenPair;
          try {
            tokens = await this.authClient.refresh({
              refreshToken: latest.refreshToken,
              requestId: context.requestId,
              clientIp: context.clientIp,
              userAgent: context.userAgent,
            });
          } catch (error) {
            if (error instanceof AppError && (error.status === 401 || error.status === 403)) {
              await this.store.delete(sessionId).catch(() => undefined);
              throw AppError.unauthenticated(
                "Your session has ended. Please sign in again.",
                ERROR_CODES.SESSION_EXPIRED,
                context.requestId,
              );
            }
            // Dependency outage (503/network): retain the record so the user is
            // not logged out by a transient failure; surface a retryable error.
            throw error;
          }

          const claims = decodeAccessTokenClaims(tokens.accessToken);
          const now = this.now();
          const updated: SessionRecord = {
            ...latest,
            kind: claims.kind,
            roles: claims.roles.length > 0 ? claims.roles : latest.roles,
            permissions: claims.permissions,
            accessToken: tokens.accessToken,
            accessExpiresAt: now + tokens.expiresIn * 1000,
            refreshToken: tokens.refreshToken,
            refreshExpiresAt: now + this.sessionTtlSeconds * 1000,
            lastSeenAt: now,
          };
          await this.store.set(
            sessionId,
            this.sealRecord(updated),
            this.sessionTtlSeconds,
          );
          return updated;
        } finally {
          await this.store
            .releaseRefreshLock(sessionId, lockToken)
            .catch(() => undefined);
        }
      }

      if (this.now() >= deadline) {
        throw AppError.serviceUnavailable(
          "We're refreshing your session. Please try again in a moment.",
          ERROR_CODES.SESSION_REFRESH_BUSY,
          context.requestId,
          1,
        );
      }

      await this.sleep(this.pollIntervalMs);

      const stored = await this.store.get(sessionId);
      if (!stored) {
        throw AppError.unauthenticated(
          "Your session has ended. Please sign in again.",
          ERROR_CODES.SESSION_EXPIRED,
          context.requestId,
        );
      }
      const latest = this.openRecord(stored);
      if (this.isFreshEnough(latest, initialAccessExpiresAt, options.forceRefresh)) {
        return latest;
      }
    }
  }

  private isFreshEnough(
    session: SessionRecord,
    initialAccessExpiresAt: number,
    forceRefresh: boolean,
  ): boolean {
    if (forceRefresh) {
      return session.accessExpiresAt > initialAccessExpiresAt;
    }
    return session.accessExpiresAt - this.now() > this.refreshSkewMs;
  }

  /**
   * Update the cached emailVerified flag after a successful verification.
   * Preserves the session TTL and sealed tokens without forcing a refresh.
   */
  async markEmailVerified(sessionId: string): Promise<void> {
    const stored = await this.store.get(sessionId).catch(() => null);
    if (!stored) return;
    let session: SessionRecord;
    try {
      session = this.openRecord(stored);
    } catch {
      return;
    }
    if (session.emailVerified) return;
    const now = this.now();
    const updated: SessionRecord = {
      ...session,
      emailVerified: true,
      lastSeenAt: now,
    };
    const ttlSeconds = Math.max(
      1,
      Math.ceil((updated.refreshExpiresAt - now) / 1000),
    );
    await this.store.set(sessionId, this.sealRecord(updated), ttlSeconds);
  }

  /** Delete only the local session record (used when the API has already rejected the session). */
  async removeSession(sessionId: string): Promise<void> {
    await this.store.delete(sessionId).catch(() => undefined);
  }

  /** Best-effort API logout, then delete the Redis record. Always clears local state. */
  async destroySession(
    sessionId: string,
    context: SessionRequestContext,
  ): Promise<void> {
    const stored = await this.store.get(sessionId).catch(() => null);
    if (stored) {
      try {
        const session = this.openRecord(stored);
        await this.authClient.logout({
          refreshToken: session.refreshToken,
          accessToken: session.accessToken,
          requestId: context.requestId,
          clientIp: context.clientIp,
          userAgent: context.userAgent,
        });
      } catch {
        // Logout is best-effort: delete local session even if Nest is down.
      }
    }
    await this.store.delete(sessionId).catch(() => undefined);
  }

  private async touchLastSeen(
    sessionId: string,
    session: SessionRecord,
    now: number,
  ): Promise<void> {
    if (now - session.lastSeenAt < 60_000) return;
    const touched: SessionRecord = { ...session, lastSeenAt: now };
    const ttlSeconds = Math.max(
      1,
      Math.ceil((session.refreshExpiresAt - now) / 1000),
    );
    await this.store
      .set(sessionId, this.sealRecord(touched), ttlSeconds)
      .catch(() => undefined);
  }

  private sealRecord(session: SessionRecord): StoredSessionRecord {
    const {
      accessToken,
      refreshToken,
      ...metadata
    } = session;
    return {
      ...metadata,
      sealedTokens: this.cryptor.seal({ accessToken, refreshToken }),
    };
  }

  private openRecord(stored: StoredSessionRecord): SessionRecord {
    const tokens = this.cryptor.open(stored.sealedTokens);
    const { sealedTokens: _sealed, ...metadata } = stored;
    void _sealed;
    return {
      ...metadata,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }
}
