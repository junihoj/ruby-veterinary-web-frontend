import { describe, expect, it, vi } from "vitest";

import { AppError, ERROR_CODES } from "@/shared/api/errors";
import { SessionCryptor } from "@/shared/api/server/session-crypto";
import { SessionService } from "@/shared/api/server/session-service";
import { MemorySessionStore } from "@/shared/api/server/session-store";
import type { SessionAuthClient } from "@/shared/api/server/session-auth-client";
import type { SessionRecord, SessionUser } from "@/shared/api/server/session-types";

import { makeTokenPair } from "../helpers/tokens";

const CRYPTOR = new SessionCryptor(
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
);
const CONTEXT = {
  requestId: "req-session-test",
  clientIp: "203.0.113.10",
  userAgent: "vitest",
};
const USER: SessionUser = {
  id: "user-1",
  email: "owner@example.test",
  displayName: "Sam Owner",
  kind: "client",
  roles: ["client"],
  emailVerified: true,
};

function createHarness(options: {
  now?: () => number;
  waitTimeoutMs?: number;
  lockTtlMs?: number;
  pollIntervalMs?: number;
} = {}) {
  const store = new MemorySessionStore({ now: options.now });
  const authClient: SessionAuthClient & {
    refresh: ReturnType<typeof vi.fn<SessionAuthClient["refresh"]>>;
    logout: ReturnType<typeof vi.fn<SessionAuthClient["logout"]>>;
  } = {
    refresh: vi.fn<SessionAuthClient["refresh"]>(),
    logout: vi.fn<SessionAuthClient["logout"]>(),
  };
  const service = new SessionService({
    store,
    cryptor: CRYPTOR,
    authClient,
    now: options.now,
    waitTimeoutMs: options.waitTimeoutMs ?? 500,
    lockTtlMs: options.lockTtlMs ?? 2_000,
    pollIntervalMs: options.pollIntervalMs ?? 2,
    refreshSkewMs: 60_000,
    sessionTtlSeconds: 2_592_000,
  });
  return { service, store, authClient };
}

describe("SessionService", () => {
  it("creates a session with sealed tokens and resolves it back", async () => {
    const { service, store } = createHarness();
    const tokens = makeTokenPair("initial");

    const created = await service.createSession({ tokens, user: USER }, CONTEXT);
    expect(created.sessionId).toMatch(/^[A-Za-z0-9_-]{40,}$/);
    expect(created.session.email).toBe(USER.email);
    expect(created.session.permissions).toEqual(["pets:read"]);

    const stored = await store.get(created.sessionId);
    expect(stored).not.toBeNull();
    expect(stored?.sealedTokens).not.toContain(tokens.accessToken);
    expect(stored?.sealedTokens).not.toContain(tokens.refreshToken);
    expect(stored?.sealedTokens.startsWith("v1.")).toBe(true);
    // Raw token fields are never persisted alongside the sealed blob.
    expect(stored).not.toHaveProperty("accessToken");
    expect(stored).not.toHaveProperty("refreshToken");

    const resolved = await service.getSession(created.sessionId, CONTEXT);
    expect(resolved?.accessToken).toBe(tokens.accessToken);
    expect(resolved?.refreshToken).toBe(tokens.refreshToken);
  });

  it("returns null for an unknown session and rejects a corrupt record", async () => {
    const { service, store } = createHarness();
    expect(await service.getSession("missing", CONTEXT)).toBeNull();

    const created = await service.createSession(
      { tokens: makeTokenPair("corrupt"), user: USER },
      CONTEXT,
    );
    const stored = await store.get(created.sessionId);
    expect(stored).not.toBeNull();
    await store.set(
      created.sessionId,
      { ...stored!, sealedTokens: "v1.bad.bad.bad" },
      60,
    );
    await expect(service.getSession(created.sessionId, CONTEXT)).rejects.toMatchObject({
      status: 401,
      code: "SESSION_CORRUPT",
    });
    expect(await store.get(created.sessionId)).toBeNull();
  });

  it("does not refresh when the access token is fresh", async () => {
    const { service, authClient } = createHarness();
    const created = await service.createSession(
      { tokens: makeTokenPair("fresh", { expiresIn: 900 }), user: USER },
      CONTEXT,
    );
    const resolved = await service.getSession(created.sessionId, CONTEXT);
    expect(resolved?.accessToken).toBe(
      makeTokenPair("fresh", { expiresIn: 900 }).accessToken,
    );
    expect(authClient.refresh).not.toHaveBeenCalled();
  });

  it("refreshes within the skew window and updates cached claims", async () => {
    const { service, authClient } = createHarness();
    const initial = makeTokenPair("initial", { expiresIn: 30 });
    const created = await service.createSession(
      { tokens: initial, user: USER },
      CONTEXT,
    );
    const refreshed = makeTokenPair("refreshed", {
      expiresIn: 900,
      permissions: ["pets:read", "pets:write"],
      roles: ["client", "vip"],
    });
    authClient.refresh.mockResolvedValue(refreshed);

    const resolved = await service.getSession(created.sessionId, CONTEXT);
    expect(authClient.refresh).toHaveBeenCalledTimes(1);
    expect(authClient.refresh).toHaveBeenCalledWith({
      refreshToken: initial.refreshToken,
      requestId: CONTEXT.requestId,
      clientIp: CONTEXT.clientIp,
      userAgent: CONTEXT.userAgent,
    });
    expect(resolved?.accessToken).toBe(refreshed.accessToken);
    expect(resolved?.refreshToken).toBe(refreshed.refreshToken);
    expect(resolved?.permissions).toEqual(["pets:read", "pets:write"]);
    expect(resolved?.roles).toEqual(["client", "vip"]);
  });

  it("single-flights concurrent refresh across callers", async () => {
    const { service, authClient } = createHarness();
    const created = await service.createSession(
      { tokens: makeTokenPair("initial", { expiresIn: 30 }), user: USER },
      CONTEXT,
    );
    const refreshed = makeTokenPair("rotated", { expiresIn: 900 });
    authClient.refresh.mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, 25));
      return refreshed;
    });

    const [first, second] = await Promise.all([
      service.getSession(created.sessionId, CONTEXT),
      service.getSession(created.sessionId, CONTEXT),
    ]);

    expect(authClient.refresh).toHaveBeenCalledTimes(1);
    expect(first?.accessToken).toBe(refreshed.accessToken);
    expect(second?.accessToken).toBe(refreshed.accessToken);
  });

  it("returns retryable 503 when the refresh lock cannot be acquired in time", async () => {
    const { service, store, authClient } = createHarness({
      waitTimeoutMs: 20,
      pollIntervalMs: 2,
    });
    const created = await service.createSession(
      { tokens: makeTokenPair("locked", { expiresIn: 30 }), user: USER },
      CONTEXT,
    );
    const lockToken = await store.acquireRefreshLock(created.sessionId, 2_000);
    expect(lockToken).not.toBeNull();

    await expect(service.getSession(created.sessionId, CONTEXT)).rejects.toMatchObject({
      status: 503,
      code: ERROR_CODES.SESSION_REFRESH_BUSY,
      retryAfter: 1,
    });
    expect(authClient.refresh).not.toHaveBeenCalled();
    // The waiters did not clear the session; the lock owner may still refresh.
    expect(await store.get(created.sessionId)).not.toBeNull();
  });

  it("deletes the session and returns 401 when refresh is rejected", async () => {
    const { service, store, authClient } = createHarness();
    const created = await service.createSession(
      { tokens: makeTokenPair("revoked", { expiresIn: 30 }), user: USER },
      CONTEXT,
    );
    authClient.refresh.mockRejectedValue(
      AppError.unauthenticated("Revoked", ERROR_CODES.UNAUTHENTICATED, CONTEXT.requestId),
    );

    await expect(service.getSession(created.sessionId, CONTEXT)).rejects.toMatchObject({
      status: 401,
      code: ERROR_CODES.SESSION_EXPIRED,
    });
    expect(await store.get(created.sessionId)).toBeNull();
  });

  it("keeps the session on transient refresh outage and surfaces 503", async () => {
    const { service, store, authClient } = createHarness();
    const created = await service.createSession(
      { tokens: makeTokenPair("outage", { expiresIn: 30 }), user: USER },
      CONTEXT,
    );
    authClient.refresh.mockRejectedValue(AppError.serviceUnavailable());

    await expect(service.getSession(created.sessionId, CONTEXT)).rejects.toMatchObject({
      status: 503,
      code: ERROR_CODES.UPSTREAM_UNAVAILABLE,
    });
    expect(await store.get(created.sessionId)).not.toBeNull();
  });

  it("returns null once the refresh lifetime has elapsed", async () => {
    let now = 1_000_000;
    const { service, authClient } = createHarness({ now: () => now });
    const created = await service.createSession(
      { tokens: makeTokenPair("expired", { expiresIn: 900 }), user: USER },
      CONTEXT,
    );
    now += 2_592_000 * 1000 + 1;
    expect(await service.getSession(created.sessionId, CONTEXT)).toBeNull();
    expect(authClient.refresh).not.toHaveBeenCalled();
  });

  it("destroys a session with best-effort upstream logout", async () => {
    const { service, store, authClient } = createHarness();
    const tokens = makeTokenPair("logout");
    const created = await service.createSession({ tokens, user: USER }, CONTEXT);
    authClient.logout.mockResolvedValue(undefined);

    await service.destroySession(created.sessionId, CONTEXT);
    expect(authClient.logout).toHaveBeenCalledWith({
      refreshToken: tokens.refreshToken,
      accessToken: tokens.accessToken,
      requestId: CONTEXT.requestId,
      clientIp: CONTEXT.clientIp,
      userAgent: CONTEXT.userAgent,
    });
    expect(await store.get(created.sessionId)).toBeNull();
  });

  it("still deletes the session when upstream logout fails", async () => {
    const { service, store, authClient } = createHarness();
    const created = await service.createSession(
      { tokens: makeTokenPair("logout-fail"), user: USER },
      CONTEXT,
    );
    authClient.logout.mockRejectedValue(new Error("network down"));

    await expect(service.destroySession(created.sessionId, CONTEXT)).resolves.toBeUndefined();
    expect(await store.get(created.sessionId)).toBeNull();
  });

  it("rejects tokens with malformed claims", async () => {
    const { service } = createHarness();
    const badTokens = {
      ...makeTokenPair("bad"),
      accessToken: "not-a-jwt",
    };
    await expect(
      service.createSession({ tokens: badTokens, user: USER }, CONTEXT),
    ).rejects.toMatchObject({
      status: 503,
      code: "UPSTREAM_INVALID_RESPONSE",
    });
  });

  it("decodes token kind over the user payload kind", async () => {
    const { service } = createHarness();
    const tokens = makeTokenPair("staff", {
      kind: "staff",
      roles: ["nurse"],
      permissions: ["inbox:read"],
    });
    const created = await service.createSession(
      { tokens, user: { ...USER, kind: "client", roles: ["client"] } },
      CONTEXT,
    );
    expect(created.session.kind).toBe("staff");
    expect(created.session.permissions).toEqual(["inbox:read"]);
    expect(created.session.roles).toEqual(["nurse"]);
  });

  it("marks an existing session email as verified without changing tokens or TTL", async () => {
    const { service, store } = createHarness();
    const created = await service.createSession(
      { tokens: makeTokenPair("verify"), user: { ...USER, emailVerified: false } },
      CONTEXT,
    );
    expect(created.session.emailVerified).toBe(false);
    await service.markEmailVerified(created.sessionId);
    const stored = await store.get(created.sessionId);
    const updated = await service.getSession(created.sessionId, CONTEXT);
    expect(stored?.emailVerified).toBe(true);
    expect(updated?.emailVerified).toBe(true);
    expect(updated?.accessToken).toBe(created.session.accessToken);
    expect(updated?.refreshToken).toBe(created.session.refreshToken);
  });
});

export type { SessionRecord };
