import { http, HttpResponse } from "msw";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  loginHandler,
  logoutHandler,
  refreshHandler,
  sessionHandler,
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
const TEST_KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
const COOKIE_NAME =
  process.env.NODE_ENV === "production" ? "__Host-rv_session" : "rv_session";

const USER = {
  id: "user-1",
  email: "owner@example.test",
  displayName: "Sam Owner",
  kind: "client" as const,
  roles: ["client"],
  emailVerified: true,
};

interface RequestOptions {
  method?: string;
  body?: unknown;
  cookie?: string;
  origin?: string | null;
  fetchSite?: string;
  headers?: Record<string, string>;
}

function bffRequest(path: string, options: RequestOptions = {}): NextRequest {
  const headers = new Headers(options.headers);
  if (options.origin !== null) {
    headers.set("origin", options.origin ?? APP_ORIGIN);
  }
  if (options.fetchSite) headers.set("sec-fetch-site", options.fetchSite);
  if (options.cookie) headers.set("cookie", options.cookie);
  if (options.body !== undefined) headers.set("content-type", "application/json");

  return new NextRequest(new URL(path, APP_ORIGIN), {
    method: options.method ?? "POST",
    headers,
    body:
      options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

function sessionCookieFrom(response: Response): string {
  const setCookies = response.headers.getSetCookie();
  expect(setCookies.length).toBeGreaterThan(0);
  const raw = setCookies[0];
  const [pair] = raw.split(";");
  expect(pair.startsWith(`${COOKIE_NAME}=`)).toBe(true);
  return pair;
}

interface BffJsonBody {
  data: {
    authenticated?: boolean;
    user?: ({ email?: string } & Record<string, unknown>) | null;
  };
  error: {
    code: string;
    message: string;
    details: Array<{ field: string; issue: string }>;
  };
  meta: { requestId?: string };
}

async function jsonBody(response: Response): Promise<BffJsonBody> {
  return (await response.json()) as BffJsonBody;
}

function setupSessionService(): void {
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
}

function mockLogin(tokens = makeTokenPair("login")) {
  let lastBody: unknown;
  let lastHeaders: Headers | null = null;
  server.use(
    http.post(`${API_BASE}/auth/login`, async ({ request }) => {
      lastBody = await request.json();
      lastHeaders = request.headers;
      return HttpResponse.json({
        data: { tokens, user: USER },
        meta: { requestId: "upstream" },
      });
    }),
  );
  return {
    get body() {
      return lastBody;
    },
    get headers() {
      return lastHeaders;
    },
  };
}

beforeEach(() => {
  setupSessionService();
});

afterEach(() => {
  setSessionServiceForTests(null);
});

describe("auth BFF handlers", () => {
  it("logs in, sets an opaque HttpOnly cookie, and never leaks API tokens", async () => {
    const tokens = makeTokenPair("login");
    const upstream = mockLogin(tokens);

    const response = await loginHandler(
      bffRequest("/api/auth/login", {
        body: { email: " OWNER@Example.TEST ", password: "correct horse" },
        headers: {
          "x-request-id": "req-login-1",
          "x-forwarded-for": "198.51.100.2, 203.0.113.7",
          "user-agent": "vitest-browser",
        },
      }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-request-id")).toBe("req-login-1");
    const text = await response.text();
    expect(text).not.toContain(tokens.accessToken);
    expect(text).not.toContain(tokens.refreshToken);
    const parsed = JSON.parse(text);
    expect(parsed.data.user).toEqual({
      id: USER.id,
      email: USER.email,
      displayName: USER.displayName,
      kind: "client",
      roles: ["client"],
      permissions: ["pets:read"],
      emailVerified: true,
    });
    expect(parsed.meta.requestId).toBe("req-login-1");
    expect(text).not.toContain("accessToken");

    const cookieHeader = response.headers.getSetCookie()[0];
    expect(cookieHeader).toContain("HttpOnly");
    expect(cookieHeader).toContain("SameSite=Lax");
    expect(cookieHeader).toContain("Path=/");
    expect(cookieHeader).toContain("Max-Age=2592000");
    expect(cookieHeader).not.toContain(tokens.accessToken);

    expect(upstream.body).toEqual({
      email: "owner@example.test",
      password: "correct horse",
    });
    // Only the validated right-most IP is forwarded upstream.
    expect(upstream.headers?.get("x-forwarded-for")).toBe("203.0.113.7");
    expect(upstream.headers?.get("x-request-id")).toBe("req-login-1");
  });

  it("returns a safe unauthenticated session response without a cookie", async () => {
    const response = await sessionHandler(
      bffRequest("/api/auth/session", { method: "GET", origin: null }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.getSetCookie()).toHaveLength(0);
    expect(await jsonBody(response)).toEqual({
      data: { authenticated: false, user: null },
      meta: { requestId: expect.any(String) },
    });
  });

  it("clears the cookie when the session reference is stale", async () => {
    const response = await sessionHandler(
      bffRequest("/api/auth/session", {
        method: "GET",
        origin: null,
        cookie: `${COOKIE_NAME}=no-such-session`,
      }),
    );
    expect(response.status).toBe(200);
    expect((await jsonBody(response)).data).toEqual({
      authenticated: false,
      user: null,
    });
    const cleared = response.headers.getSetCookie()[0];
    expect(cleared).toContain(`${COOKIE_NAME}=`);
    expect(cleared).toContain("Max-Age=0");
  });

  it("completes login -> session -> refresh -> logout end to end", async () => {
    const loginTokens = makeTokenPair("login");
    mockLogin(loginTokens);

    const loginResponse = await loginHandler(
      bffRequest("/api/auth/login", {
        body: { email: USER.email, password: "correct horse" },
      }),
    );
    const cookie = sessionCookieFrom(loginResponse);

    const sessionResponse = await sessionHandler(
      bffRequest("/api/auth/session", {
        method: "GET",
        origin: null,
        cookie,
      }),
    );
    expect(sessionResponse.status).toBe(200);
    const sessionBody = await jsonBody(sessionResponse);
    expect(sessionBody.data.authenticated).toBe(true);
    expect(sessionBody.data.user?.email).toBe(USER.email);

    const refreshedTokens = makeTokenPair("rotated", { expiresIn: 901 });
    let refreshBody: unknown;
    server.use(
      http.post(`${API_BASE}/auth/refresh`, async ({ request }) => {
        refreshBody = await request.json();
        return HttpResponse.json({
          data: { tokens: refreshedTokens, user: USER },
        });
      }),
    );

    const refreshResponse = await refreshHandler(
      bffRequest("/api/auth/refresh", { cookie }),
    );
    expect(refreshResponse.status).toBe(200);
    expect(refreshResponse.headers.getSetCookie()[0]).toContain(
      `${COOKIE_NAME}=`,
    );
    expect(refreshBody).toEqual({ refreshToken: loginTokens.refreshToken });
    expect((await jsonBody(refreshResponse)).data.user?.email).toBe(USER.email);

    let logoutAuthHeader: string | null = null;
    let logoutBody: unknown;
    server.use(
      http.post(`${API_BASE}/auth/logout`, async ({ request }) => {
        logoutAuthHeader = request.headers.get("authorization");
        logoutBody = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
    );

    const logoutResponse = await logoutHandler(
      bffRequest("/api/auth/logout", { cookie }),
    );
    expect(logoutResponse.status).toBe(204);
    expect(logoutAuthHeader).toBe(`Bearer ${refreshedTokens.accessToken}`);
    expect(logoutBody).toEqual({ refreshToken: refreshedTokens.refreshToken });
    const cleared = logoutResponse.headers.getSetCookie()[0];
    expect(cleared).toContain("Max-Age=0");

    const afterLogout = await sessionHandler(
      bffRequest("/api/auth/session", {
        method: "GET",
        origin: null,
        cookie,
      }),
    );
    expect(afterLogout.status).toBe(200);
    expect((await jsonBody(afterLogout)).data).toEqual({
      authenticated: false,
      user: null,
    });
  });

  it("rejects unsafe requests without valid CSRF signals", async () => {
    const upstream = mockLogin();
    const response = await loginHandler(
      bffRequest("/api/auth/login", {
        body: { email: USER.email, password: "secret" },
        origin: null,
      }),
    );
    expect(response.status).toBe(403);
    expect((await jsonBody(response)).error.code).toBe("CSRF_REJECTED");
    expect(upstream.body).toBeUndefined();

    const crossSite = await loginHandler(
      bffRequest("/api/auth/login", {
        body: { email: USER.email, password: "secret" },
        origin: "https://evil.example.test",
      }),
    );
    expect(crossSite.status).toBe(403);
    expect((await jsonBody(crossSite)).error.code).toBe("CSRF_REJECTED");
  });

  it("maps validation failures to 422 field details", async () => {
    const upstream = mockLogin();
    const response = await loginHandler(
      bffRequest("/api/auth/login", {
        body: { email: "bad-email", password: "" },
      }),
    );
    expect(response.status).toBe(422);
    const body = await jsonBody(response);
    expect(body.error.code).toBe("VALIDATION_FAILED");
    expect(
      body.error.details.map((detail) => detail.field),
    ).toEqual(expect.arrayContaining(["email", "password"]));
    expect(upstream.body).toBeUndefined();
  });

  it("rejects malformed JSON with the shared error envelope", async () => {
    const request = new NextRequest(new URL("/api/auth/login", APP_ORIGIN), {
      method: "POST",
      headers: {
        origin: APP_ORIGIN,
        "content-type": "application/json",
      },
      body: "{not json",
    });
    const response = await loginHandler(request);
    expect(response.status).toBe(422);
    expect((await jsonBody(response)).error.code).toBe("VALIDATION_FAILED");
  });

  it("maps upstream rate limits and preserves Retry-After", async () => {
    server.use(
      http.post(`${API_BASE}/auth/login`, () =>
        HttpResponse.json(
          {
            error: {
              code: "RATE_LIMITED",
              message: "Too many sign-in attempts. Please wait and try again.",
              requestId: "upstream",
            },
          },
          { status: 429, headers: { "Retry-After": "600" } },
        ),
      ),
    );
    const response = await loginHandler(
      bffRequest("/api/auth/login", {
        body: { email: USER.email, password: "secret" },
      }),
    );
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("600");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect((await jsonBody(response)).error.code).toBe("RATE_LIMITED");
    expect(response.headers.getSetCookie()).toHaveLength(0);
  });

  it("maps invalid credentials to 401 and clears any stale cookie", async () => {
    server.use(
      http.post(`${API_BASE}/auth/login`, () =>
        HttpResponse.json(
          {
            error: {
              code: "INVALID_CREDENTIALS",
              message: "Invalid email or password.",
              requestId: "upstream",
            },
          },
          { status: 401 },
        ),
      ),
    );
    const response = await loginHandler(
      bffRequest("/api/auth/login", {
        body: { email: USER.email, password: "wrong" },
        cookie: `${COOKIE_NAME}=stale`,
      }),
    );
    expect(response.status).toBe(401);
    const body = await jsonBody(response);
    expect(body.error.code).toBe("INVALID_CREDENTIALS");
    expect(body.error.message).toBe("Invalid email or password.");
    expect(response.headers.getSetCookie()[0]).toContain("Max-Age=0");
  });

  it("maps unexpected upstream payloads to 503 with retry guidance", async () => {
    server.use(
      http.post(`${API_BASE}/auth/login`, () =>
        HttpResponse.json({ data: { nope: true } }),
      ),
    );
    const response = await loginHandler(
      bffRequest("/api/auth/login", {
        body: { email: USER.email, password: "secret" },
      }),
    );
    expect(response.status).toBe(503);
    expect(response.headers.get("retry-after")).toBe("2");
    expect((await jsonBody(response)).error.code).toBe("UPSTREAM_INVALID_RESPONSE");
  });

  it("requires an authenticated session for refresh", async () => {
    const noCookie = await refreshHandler(
      bffRequest("/api/auth/refresh", { origin: null, fetchSite: "same-origin" }),
    );
    expect(noCookie.status).toBe(401);
    expect((await jsonBody(noCookie)).error.code).toBe("UNAUTHENTICATED");
    expect(noCookie.headers.getSetCookie()[0]).toContain("Max-Age=0");

    const stale = await refreshHandler(
      bffRequest("/api/auth/refresh", {
        cookie: `${COOKIE_NAME}=gone`,
        origin: null,
        fetchSite: "same-origin",
      }),
    );
    expect(stale.status).toBe(401);
    expect((await jsonBody(stale)).error.code).toBe("SESSION_EXPIRED");
    expect(stale.headers.getSetCookie()[0]).toContain("Max-Age=0");
    expect(stale.headers.getSetCookie()[0]).toContain(COOKIE_NAME);
  });

  it("returns 401 and clears the cookie when refresh is rejected upstream", async () => {
    const loginTokens = makeTokenPair("login");
    mockLogin(loginTokens);
    const loginResponse = await loginHandler(
      bffRequest("/api/auth/login", {
        body: { email: USER.email, password: "secret" },
      }),
    );
    const cookie = sessionCookieFrom(loginResponse);

    server.use(
      http.post(`${API_BASE}/auth/refresh`, () =>
        HttpResponse.json(
          {
            error: {
              code: "INVALID_CREDENTIALS",
              message: "Refresh token revoked.",
              requestId: "upstream",
            },
          },
          { status: 401 },
        ),
      ),
    );

    const response = await refreshHandler(
      bffRequest("/api/auth/refresh", { cookie }),
    );
    expect(response.status).toBe(401);
    expect((await jsonBody(response)).error.code).toBe("SESSION_EXPIRED");
    expect(response.headers.getSetCookie()[0]).toContain("Max-Age=0");
  });

  it("makes logout idempotent when no session is present", async () => {
    const response = await logoutHandler(
      bffRequest("/api/auth/logout", { origin: null, fetchSite: "same-origin" }),
    );
    expect(response.status).toBe(204);
    expect(response.headers.getSetCookie()[0]).toContain("Max-Age=0");
  });
});
