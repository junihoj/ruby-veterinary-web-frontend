import { http, HttpResponse } from "msw";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  accountDeletionHandler,
  dataExportHandler,
  petsHandler,
  subscriptionCreateHandler,
  subscriptionUpdateHandler,
} from "@/features/account/server";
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
const SUB_ID = "sub_00000000-0000-4000-8000-000000000001";

const CLIENT = {
  id: "user-client-1",
  email: "owner@example.test",
  displayName: "Sam Owner",
  kind: "client" as const,
  roles: ["client"],
  emailVerified: true,
};

const SUBSCRIPTION = {
  id: SUB_ID,
  productId: "prd_00000000-0000-4000-8000-000000000001",
  productName: "Heartgard Plus",
  variantId: "var_00000000-0000-4000-8000-000000000001",
  variantName: "10-25 kg",
  petId: "00000000-0000-4000-8000-000000000002",
  frequency: "monthly",
  status: "cancelled",
  nextOrderAt: "2027-01-01T00:00:00.000Z",
  cancelReason: "Moved to a new clinic",
  hasAuthorization: true,
  renewalAttempts: 0,
  nextRetryAt: null,
  lastFailureReason: null,
  activatedAt: "2026-11-01T00:00:00.000Z",
  pausedAt: null,
  cancelledAt: "2026-12-22T00:00:00.000Z",
  createdAt: "2026-10-01T00:00:00.000Z",
  updatedAt: "2026-12-22T00:00:00.000Z",
};

interface Body {
  data?: Record<string, unknown>;
  error?: { code: string; message: string; details?: Array<{ field: string }> };
  meta?: { requestId?: string };
}

async function json(response: Response): Promise<Body> {
  return (await response.json()) as Body;
}

function request(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    cookie?: string;
    origin?: string | null;
  } = {},
): NextRequest {
  const headers = new Headers();
  if (options.origin !== null) headers.set("origin", APP_ORIGIN);
  if (options.cookie) headers.set("cookie", options.cookie);
  if (options.body !== undefined) headers.set("content-type", "application/json");
  return new NextRequest(new URL(path, APP_ORIGIN), {
    method: options.method ?? "POST",
    headers,
    body:
      options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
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

async function createClientSession(service: SessionService) {
  const tokens = makeTokenPair("account", {
    kind: "client",
    roles: ["client"],
    permissions: [],
  });
  const created = await service.createSession(
    { tokens, user: CLIENT },
    { requestId: "req-login", clientIp: null, userAgent: null },
  );
  return {
    cookie: `${COOKIE_NAME}=${created.sessionId}`,
    sessionId: created.sessionId,
    tokens,
  };
}

beforeEach(() => {
  setupSessionService();
});

afterEach(() => {
  setSessionServiceForTests(null);
});

describe("account BFF handlers", () => {
  it("requires an authenticated client session and CSRF", async () => {
    const noSession = await dataExportHandler(
      request("/api/account/data-export"),
    );
    expect(noSession.status).toBe(401);
    expect((await json(noSession)).error?.code).toBe("UNAUTHENTICATED");

    const service = setupSessionService();
    const { cookie } = await createClientSession(service);
    const noCsrf = await dataExportHandler(
      request("/api/account/data-export", { cookie, origin: null }),
    );
    expect(noCsrf.status).toBe(403);
    expect((await json(noCsrf)).error?.code).toBe("CSRF_REJECTED");
  });

  it("queues a data export with the session bearer token", async () => {
    const service = setupSessionService();
    const { cookie, tokens } = await createClientSession(service);
    let authHeader: string | null = null;
    server.use(
      http.get(`${API_BASE}/auth/me/data-export`, ({ request: req }) => {
        authHeader = req.headers.get("authorization");
        return HttpResponse.json(
          { data: { status: "queued" }, meta: { requestId: "upstream" } },
          { status: 202 },
        );
      }),
    );
    const response = await dataExportHandler(
      request("/api/account/data-export", { cookie }),
    );
    expect(response.status).toBe(202);
    expect(authHeader).toBe(`Bearer ${tokens.accessToken}`);
    expect((await json(response)).data).toEqual({ status: "queued" });
  });

  it("requests deletion, removes the local session, and clears the cookie", async () => {
    const service = setupSessionService();
    const { cookie, sessionId, tokens } = await createClientSession(service);
    let authHeader: string | null = null;
    server.use(
      http.post(`${API_BASE}/auth/me/deletion-request`, ({ request: req }) => {
        authHeader = req.headers.get("authorization");
        return HttpResponse.json(
          { data: { status: "requested" }, meta: { requestId: "upstream" } },
          { status: 202 },
        );
      }),
    );
    const response = await accountDeletionHandler(
      request("/api/account/deletion-request", { cookie }),
    );
    expect(response.status).toBe(202);
    expect(authHeader).toBe(`Bearer ${tokens.accessToken}`);
    expect((await json(response)).data).toEqual({ status: "requested" });
    const cleared = response.headers.getSetCookie()[0];
    expect(cleared).toContain(`${COOKIE_NAME}=`);
    expect(cleared).toContain("Max-Age=0");

    const session = await service.getSession(sessionId, {
      requestId: "req-after",
      clientIp: null,
      userAgent: null,
    });
    expect(session).toBeNull();
  });

  it("forwards subscription updates with validation and route params", async () => {
    const service = setupSessionService();
    const { cookie, tokens } = await createClientSession(service);
    const received: Array<{
      url: string;
      body: unknown;
      auth: string | null;
    }> = [];
    server.use(
      http.patch(`${API_BASE}/subscriptions/${SUB_ID}`, async ({ request }) => {
        received.push({
          url: request.url,
          body: await request.json(),
          auth: request.headers.get("authorization"),
        });
        return HttpResponse.json({
          data: SUBSCRIPTION,
          meta: { requestId: "upstream" },
        });
      }),
    );

    const response = await subscriptionUpdateHandler(
      request(`/api/account/subscriptions/${SUB_ID}`, {
        method: "PATCH",
        cookie,
        body: { status: "cancelled", cancelReason: "Moved to a new clinic" },
      }),
      { params: Promise.resolve({ id: SUB_ID }) },
    );
    expect(response.status).toBe(200);
    expect(received[0]?.auth).toBe(`Bearer ${tokens.accessToken}`);
    expect(received[0]?.body).toEqual({
      status: "cancelled",
      cancelReason: "Moved to a new clinic",
    });
    expect((await json(response)).data?.id).toBe(SUB_ID);
  });

  it("rejects invalid subscriptions and payloads before upstream", async () => {
    const service = setupSessionService();
    const { cookie } = await createClientSession(service);
    let called = false;
    server.use(
      http.patch(`${API_BASE}/subscriptions/*`, () => {
        called = true;
        return HttpResponse.json({ data: SUBSCRIPTION });
      }),
    );
    const badId = await subscriptionUpdateHandler(
      request("/api/account/subscriptions/not-a-sub", {
        method: "PATCH",
        cookie,
        body: { status: "paused" },
      }),
      { params: Promise.resolve({ id: "not-a-sub" }) },
    );
    expect(badId.status).toBe(404);
    const badBody = await subscriptionUpdateHandler(
      request(`/api/account/subscriptions/${SUB_ID}`, {
        method: "PATCH",
        cookie,
        body: { status: "deleted" },
      }),
      { params: Promise.resolve({ id: SUB_ID }) },
    );
    expect(badBody.status).toBe(422);
    expect(called).toBe(false);
  });

  it("loads owner pets through GET /api/pets", async () => {
    const service = setupSessionService();
    const { cookie, tokens } = await createClientSession(service);
    const pets = [
      {
        id: "pet_00000000-0000-4000-8000-000000000002",
        name: "Biscuit",
        species: "dog",
        breed: "Beagle",
        status: "active",
      },
    ];
    let auth: string | null = null;
    server.use(
      http.get(`${API_BASE}/pets`, ({ request: req }) => {
        auth = req.headers.get("authorization");
        return HttpResponse.json({ data: pets, meta: { requestId: "up" } });
      }),
    );
    const response = await petsHandler(
      request("/api/pets", { method: "GET", cookie }),
    );
    expect(response.status).toBe(200);
    expect(auth).toBe(`Bearer ${tokens.accessToken}`);
    expect((await json(response)).data).toEqual(pets);
  });

  it("creates an auto-refill subscription with consent and source order", async () => {
    const service = setupSessionService();
    const { cookie, tokens } = await createClientSession(service);
    let body: unknown = null;
    let auth: string | null = null;
    server.use(
      http.post(`${API_BASE}/subscriptions`, async ({ request: req }) => {
        body = await req.json();
        auth = req.headers.get("authorization");
        return HttpResponse.json(
          { data: { ...SUBSCRIPTION, status: "active" }, meta: { requestId: "up" } },
          { status: 201 },
        );
      }),
    );
    const response = await subscriptionCreateHandler(
      request("/api/account/subscriptions", {
        cookie,
        body: {
          variantId: "var_00000000-0000-4000-8000-000000000001",
          frequency: "quarterly",
          sourceOrderId: "ord_00000000-0000-4000-8000-000000000001",
          consent: true,
        },
      }),
    );
    expect(response.status).toBe(201);
    expect(auth).toBe(`Bearer ${tokens.accessToken}`);
    expect(body).toEqual({
      variantId: "var_00000000-0000-4000-8000-000000000001",
      frequency: "quarterly",
      sourceOrderId: "ord_00000000-0000-4000-8000-000000000001",
      consent: true,
    });
  });

  it("rejects subscription creation without explicit consent", async () => {
    const service = setupSessionService();
    const { cookie } = await createClientSession(service);
    let called = false;
    server.use(
      http.post(`${API_BASE}/subscriptions`, () => {
        called = true;
        return HttpResponse.json({ data: SUBSCRIPTION });
      }),
    );
    const response = await subscriptionCreateHandler(
      request("/api/account/subscriptions", {
        cookie,
        body: {
          variantId: "var_1",
          frequency: "monthly",
          sourceOrderId: "ord_1",
          consent: false,
        },
      }),
    );
    expect(response.status).toBe(422);
    expect((await json(response)).error?.code).toBe("VALIDATION_FAILED");
    expect(called).toBe(false);
  });

  it("normalizes upstream 401 responses to SESSION_EXPIRED and removes the session", async () => {
    const service = setupSessionService();
    const { cookie, sessionId } = await createClientSession(service);
    server.use(
      http.patch(`${API_BASE}/subscriptions/${SUB_ID}`, () =>
        HttpResponse.json(
          {
            error: {
              code: "TOKEN_EXPIRED",
              message: "Token expired.",
              requestId: "upstream",
            },
          },
          { status: 401 },
        ),
      ),
    );
    const response = await subscriptionUpdateHandler(
      request(`/api/account/subscriptions/${SUB_ID}`, {
        method: "PATCH",
        cookie,
        body: { status: "paused" },
      }),
      { params: Promise.resolve({ id: SUB_ID }) },
    );
    expect(response.status).toBe(401);
    expect((await json(response)).error?.code).toBe("SESSION_EXPIRED");
    expect(response.headers.getSetCookie()[0]).toContain("Max-Age=0");
    const session = await service.getSession(sessionId, {
      requestId: "req-after",
      clientIp: null,
      userAgent: null,
    });
    expect(session).toBeNull();
  });
});
