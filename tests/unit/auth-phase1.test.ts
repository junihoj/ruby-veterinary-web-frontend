import { http, HttpResponse } from "msw";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  forgotPasswordHandler,
  registerHandler,
  resendVerificationHandler,
  resetPasswordHandler,
  sessionHandler,
  staffLoginHandler,
  verifyEmailHandler,
} from "@/features/auth/server";
import { SessionCryptor } from "@/shared/api/server/session-crypto";
import { HttpSessionAuthClient } from "@/shared/api/server/session-auth-client";
import { SessionService } from "@/shared/api/server/session-service";
import { setSessionServiceForTests } from "@/shared/api/server/session-service-instance";
import { MemorySessionStore } from "@/shared/api/server/session-store";

import { makeTokenPair } from "../helpers/tokens";
import { server } from "../msw/server";

const APP_ORIGIN = "http://localhost:3001";
const API_BASE = "http://localhost:3000/api/v1";
const TEST_KEY =
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
const COOKIE_NAME =
  process.env.NODE_ENV === "production" ? "__Host-rv_session" : "rv_session";

const CLIENT = {
  id: "user-client-1",
  email: "owner@example.test",
  displayName: "Sam Owner",
  kind: "client" as const,
  roles: ["client"],
  emailVerified: false,
};

const STAFF = {
  id: "user-staff-1",
  email: "vet@example.test",
  displayName: "Dr Vet",
  kind: "staff" as const,
  roles: ["veterinarian"],
  emailVerified: true,
};

function bffRequest(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    cookie?: string;
    headers?: Record<string, string>;
  } = {},
): NextRequest {
  const headers = new Headers(options.headers);
  headers.set("origin", APP_ORIGIN);
  if (options.cookie) headers.set("cookie", options.cookie);
  if (options.body !== undefined) {
    headers.set("content-type", "application/json");
  }
  return new NextRequest(new URL(path, APP_ORIGIN), {
    method: options.method ?? "POST",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

interface Body {
  data?: Record<string, unknown>;
  error?: {
    code: string;
    message: string;
    details?: Array<{ field: string; issue: string }>;
  };
  meta?: { requestId?: string };
}

async function json(response: Response): Promise<Body> {
  return (await response.json()) as Body;
}

function setupSessionService(): SessionService {
  const service = new SessionService({
    store: new MemorySessionStore(),
    cryptor: new SessionCryptor(TEST_KEY),
    authClient: new HttpSessionAuthClient(),
    sessionTtlSeconds: 2_592_000,
    refreshSkewMs: 60_000,
    lockTtlMs: 5_000,
    waitTimeoutMs: 500,
    pollIntervalMs: 5,
  });
  setSessionServiceForTests(service);
  return service;
}

beforeEach(() => {
  setupSessionService();
});

afterEach(() => {
  setSessionServiceForTests(null);
});

describe("Phase 1 auth BFF handlers", () => {
  it("registers a client account without creating a session", async () => {
    let received: unknown;
    server.use(
      http.post(`${API_BASE}/auth/register`, async ({ request }) => {
        received = await request.json();
        return HttpResponse.json(
          { data: CLIENT, meta: { requestId: "upstream" } },
          { status: 201 },
        );
      }),
    );

    const response = await registerHandler(
      bffRequest("/api/auth/register", {
        body: {
          displayName: "Sam Owner",
          email: " OWNER@Example.TEST ",
          phone: "+2348012345678",
          password: "correct horse battery",
        },
      }),
    );

    expect(response.status).toBe(201);
    expect(response.headers.getSetCookie()).toHaveLength(0);
    expect(received).toEqual({
      displayName: "Sam Owner",
      email: "owner@example.test",
      phone: "+2348012345678",
      password: "correct horse battery",
    });
    const parsed = await json(response);
    expect(parsed.data?.user).toMatchObject({ email: CLIENT.email });
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("validates registration input before calling the API", async () => {
    let called = false;
    server.use(
      http.post(`${API_BASE}/auth/register`, () => {
        called = true;
        return HttpResponse.json({ data: CLIENT });
      }),
    );
    const response = await registerHandler(
      bffRequest("/api/auth/register", {
        body: { email: "not-an-email", password: "short" },
      }),
    );
    expect(response.status).toBe(422);
    expect(called).toBe(false);
    const body = await json(response);
    expect(body.error?.details?.map((item) => item.field)).toEqual(
      expect.arrayContaining(["email", "password"]),
    );
  });

  it("forgot password always returns the neutral accepted response", async () => {
    let received: unknown;
    server.use(
      http.post(`${API_BASE}/auth/password/forgot`, async ({ request }) => {
        received = await request.json();
        return HttpResponse.json(
          { data: { status: "accepted" }, meta: { requestId: "upstream" } },
          { status: 202 },
        );
      }),
    );
    const response = await forgotPasswordHandler(
      bffRequest("/api/auth/forgot-password", {
        body: { email: "owner@example.test" },
      }),
    );
    expect(response.status).toBe(202);
    expect(received).toEqual({ email: "owner@example.test" });
    expect((await json(response)).data).toEqual({ status: "accepted" });
  });

  it("resets a password and maps invalid tokens", async () => {
    let received: unknown;
    server.use(
      http.post(`${API_BASE}/auth/password/reset`, async ({ request }) => {
        received = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const ok = await resetPasswordHandler(
      bffRequest("/api/auth/reset-password", {
        body: { token: "signed-token", newPassword: "new password 123" },
      }),
    );
    expect(ok.status).toBe(204);
    expect(received).toEqual({
      token: "signed-token",
      newPassword: "new password 123",
    });

    server.use(
      http.post(`${API_BASE}/auth/password/reset`, () =>
        HttpResponse.json(
          {
            error: {
              code: "INVALID_TOKEN",
              message: "Invalid or expired token.",
              requestId: "upstream",
            },
          },
          { status: 400 },
        ),
      ),
    );
    const invalid = await resetPasswordHandler(
      bffRequest("/api/auth/reset-password", {
        body: { token: "bad", newPassword: "new password 123" },
      }),
    );
    expect(invalid.status).toBe(400);
    expect((await json(invalid)).error?.code).toBe("INVALID_TOKEN");
  });

  it("verifies an email and updates the cached session flag", async () => {
    const service = setupSessionService();
    const tokens = makeTokenPair("login", {
      kind: "client",
      roles: ["client"],
      permissions: [],
    });
    const created = await service.createSession(
      { tokens, user: { ...CLIENT, kind: "client" } },
      { requestId: "req-login", clientIp: null, userAgent: null },
    );
    const cookie = `${COOKIE_NAME}=${created.sessionId}`;

    let received: unknown;
    server.use(
      http.post(`${API_BASE}/auth/email/verify`, async ({ request }) => {
        received = await request.json();
        return HttpResponse.json({
          data: { status: "verified" },
          meta: { requestId: "upstream" },
        });
      }),
    );

    const response = await verifyEmailHandler(
      bffRequest("/api/auth/verify-email", {
        body: { token: "verify-token" },
        cookie,
      }),
    );
    expect(response.status).toBe(200);
    expect(received).toEqual({ token: "verify-token" });
    expect((await json(response)).data).toEqual({ status: "verified" });

    const after = await service.getSession(created.sessionId, {
      requestId: "req-after",
      clientIp: null,
      userAgent: null,
    });
    expect(after?.emailVerified).toBe(true);

    const sessionResponse = await sessionHandler(
      bffRequest("/api/auth/session", {
        method: "GET",
        cookie,
      }),
    );
    const sessionBody = await json(sessionResponse);
    expect(
      (sessionBody.data?.user as { emailVerified?: boolean } | undefined)
        ?.emailVerified,
    ).toBe(true);
  });

  it("resend verification requires a session and forwards the bearer token", async () => {
    const noSession = await resendVerificationHandler(
      bffRequest("/api/auth/resend-verification"),
    );
    expect(noSession.status).toBe(401);

    const service = setupSessionService();
    const tokens = makeTokenPair("login", {
      kind: "client",
      roles: ["client"],
      permissions: [],
    });
    const created = await service.createSession(
      { tokens, user: CLIENT },
      { requestId: "req-login", clientIp: null, userAgent: null },
    );
    const cookie = `${COOKIE_NAME}=${created.sessionId}`;

    let authHeader: string | null = null;
    server.use(
      http.post(`${API_BASE}/auth/email/resend`, ({ request }) => {
        authHeader = request.headers.get("authorization");
        return HttpResponse.json(
          { data: { status: "accepted" }, meta: { requestId: "upstream" } },
          { status: 202 },
        );
      }),
    );

    const response = await resendVerificationHandler(
      bffRequest("/api/auth/resend-verification", { cookie }),
    );
    expect(response.status).toBe(202);
    expect(authHeader).toBe(`Bearer ${tokens.accessToken}`);
    expect((await json(response)).data).toEqual({ status: "accepted" });
  });

  it("staff login rejects client accounts, revokes tokens, and sets no cookie", async () => {
    const tokens = makeTokenPair("client-login", {
      kind: "client",
      roles: ["client"],
      permissions: [],
    });
    let logoutCalled = false;
    server.use(
      http.post(`${API_BASE}/auth/login`, () =>
        HttpResponse.json({
          data: { tokens, user: CLIENT },
          meta: { requestId: "upstream" },
        }),
      ),
      http.post(`${API_BASE}/auth/logout`, () => {
        logoutCalled = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );

    const response = await staffLoginHandler(
      bffRequest("/api/auth/staff/login", {
        body: { email: CLIENT.email, password: "password1234" },
      }),
    );
    expect(response.status).toBe(403);
    expect(response.headers.getSetCookie()).toHaveLength(0);
    expect(logoutCalled).toBe(true);
    expect((await json(response)).error?.code).toBe("FORBIDDEN");
  });

  it("staff login succeeds for a staff account", async () => {
    const tokens = makeTokenPair("staff-login", {
      kind: "staff",
      roles: ["veterinarian"],
      permissions: ["content:write"],
    });
    server.use(
      http.post(`${API_BASE}/auth/login`, () =>
        HttpResponse.json({
          data: { tokens, user: STAFF },
          meta: { requestId: "upstream" },
        }),
      ),
    );
    const response = await staffLoginHandler(
      bffRequest("/api/auth/staff/login", {
        body: { email: STAFF.email, password: "password1234" },
      }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.getSetCookie()[0]).toContain(`${COOKIE_NAME}=`);
    const user = (await json(response)).data?.user as
      | { kind?: string; permissions?: string[] }
      | undefined;
    expect(user?.kind).toBe("staff");
    expect(user?.permissions).toEqual(["content:write"]);
  });
});
