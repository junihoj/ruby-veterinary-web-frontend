import { http, HttpResponse } from "msw";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { checkoutRequestSchema, quoteRequestSchema } from "@/features/checkout";
import {
  checkoutHandler,
  checkoutQuoteHandler,
} from "@/features/checkout/server";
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
const ORDER_ID = "ord_00000000-0000-4000-8000-000000000001";

const CLIENT = {
  id: "user-client-1",
  email: "owner@example.test",
  displayName: "Sam Owner",
  kind: "client" as const,
  roles: ["client"],
  emailVerified: true,
};

const QUOTE = {
  fulfilmentMethod: "ship",
  currency: "GBP",
  subtotal: "40",
  taxTotal: "8",
  shippingTotal: "4.99",
  grandTotal: "52.99",
  lines: [],
  checkoutBlockers: [],
};

const ORDER = {
  id: ORDER_ID,
  status: "pending_payment",
  currency: "GBP",
  subtotal: "40",
  taxTotal: "8",
  shippingTotal: "4.99",
  grandTotal: "52.99",
  fulfilmentMethod: "ship",
  shippingAddress: null,
  prescriptionStatus: null,
  paymentUrl: "https://mock-payments.local/checkout/pay_abc",
  hasRxLines: false,
  reservationExpiresAt: "2026-12-21T10:00:00.000Z",
  refundedTotal: "0",
  placedAt: "2026-12-20T10:00:00.000Z",
  updatedAt: "2026-12-20T10:00:00.000Z",
  items: [],
  downloads: [],
};

interface Body {
  data?: Record<string, unknown>;
  error?: { code: string; details?: Array<{ field: string }> };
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
    idempotencyKey?: string;
  } = {},
): NextRequest {
  const headers = new Headers();
  if (options.origin !== null) headers.set("origin", APP_ORIGIN);
  if (options.cookie) headers.set("cookie", options.cookie);
  if (options.idempotencyKey) {
    headers.set("idempotency-key", options.idempotencyKey);
  }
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
  });
  setSessionServiceForTests(service);
  return service;
}

async function createClientSession(service: SessionService) {
  const tokens = makeTokenPair("checkout", {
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
    tokens,
  };
}

beforeEach(() => {
  setupSessionService();
});

afterEach(() => {
  setSessionServiceForTests(null);
});

describe("checkout schemas", () => {
  it("accepts supported fulfilment methods and rejects card/payment token fields", () => {
    expect(
      quoteRequestSchema.safeParse({ fulfilmentMethod: "pickup" }).success,
    ).toBe(true);
    expect(
      checkoutRequestSchema.safeParse({
        fulfilmentMethod: "ship",
        paymentMethodToken: "tok_visa",
      }).success,
    ).toBe(false);
    expect(
      checkoutRequestSchema.safeParse({
        fulfilmentMethod: "ship",
        cardNumber: "4242424242424242",
      }).success,
    ).toBe(false);
    expect(checkoutRequestSchema.safeParse({}).success).toBe(false);
  });
});

describe("checkout BFF handlers", () => {
  it("requires session and CSRF for quote", async () => {
    const noSession = await checkoutQuoteHandler(
      request("/api/checkout/quote", { body: {} }),
    );
    expect(noSession.status).toBe(401);
    expect((await json(noSession)).error?.code).toBe("UNAUTHENTICATED");

    const service = setupSessionService();
    const { cookie } = await createClientSession(service);
    const noCsrf = await checkoutQuoteHandler(
      request("/api/checkout/quote", {
        cookie,
        origin: null,
        body: { fulfilmentMethod: "ship" },
      }),
    );
    expect(noCsrf.status).toBe(403);
    expect((await json(noCsrf)).error?.code).toBe("CSRF_REJECTED");
  });

  it("forwards a quote request and cleans empty optional address fields", async () => {
    const service = setupSessionService();
    const { cookie, tokens } = await createClientSession(service);
    let body: unknown = null;
    let auth: string | null = null;
    server.use(
      http.post(`${API_BASE}/checkout/quote`, async ({ request: req }) => {
        body = await req.json();
        auth = req.headers.get("authorization");
        return HttpResponse.json({ data: QUOTE, meta: { requestId: "up" } });
      }),
    );
    const response = await checkoutQuoteHandler(
      request("/api/checkout/quote", {
        cookie,
        body: {
          fulfilmentMethod: "ship",
          shippingAddress: {
            line1: "1 Ruby Lane",
            line2: "",
            city: "London",
            postalCode: "SW1A 1AA",
            country: "GB",
          },
        },
      }),
    );
    expect(response.status).toBe(200);
    expect(auth).toBe(`Bearer ${tokens.accessToken}`);
    expect(body).toEqual({
      fulfilmentMethod: "ship",
      shippingAddress: {
        line1: "1 Ruby Lane",
        city: "London",
        postalCode: "SW1A 1AA",
        country: "GB",
      },
    });
    expect((await json(response)).data).toEqual(QUOTE);
  });

  it("places an order with a forwarded idempotency key and preserves paymentUrl", async () => {
    const service = setupSessionService();
    const { cookie, tokens } = await createClientSession(service);
    let body: unknown = null;
    let key: string | null = null;
    let auth: string | null = null;
    server.use(
      http.post(`${API_BASE}/checkout`, async ({ request: req }) => {
        body = await req.json();
        key = req.headers.get("idempotency-key");
        auth = req.headers.get("authorization");
        return HttpResponse.json(
          { data: ORDER, meta: { requestId: "up" } },
          { status: 201 },
        );
      }),
    );
    const response = await checkoutHandler(
      request("/api/checkout", {
        cookie,
        idempotencyKey: "3b241101-e2bb-4255-8caf-4136c566a962",
        body: { fulfilmentMethod: "pickup" },
      }),
    );
    expect(response.status).toBe(201);
    expect(auth).toBe(`Bearer ${tokens.accessToken}`);
    expect(key).toBe("3b241101-e2bb-4255-8caf-4136c566a962");
    expect(body).toEqual({ fulfilmentMethod: "pickup" });
    expect((await json(response)).data?.paymentUrl).toBe(ORDER.paymentUrl);
  });

  it("generates an idempotency key when the incoming header is missing or invalid", async () => {
    const service = setupSessionService();
    const { cookie } = await createClientSession(service);
    const keys: Array<string | null> = [];
    server.use(
      http.post(`${API_BASE}/checkout`, ({ request: req }) => {
        keys.push(req.headers.get("idempotency-key"));
        return HttpResponse.json(
          { data: ORDER, meta: { requestId: "up" } },
          { status: 201 },
        );
      }),
    );
    await checkoutHandler(
      request("/api/checkout", {
        cookie,
        body: { fulfilmentMethod: "pickup" },
      }),
    );
    await checkoutHandler(
      request("/api/checkout", {
        cookie,
        idempotencyKey: "short",
        body: { fulfilmentMethod: "pickup" },
      }),
    );
    expect(keys[0]).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
    expect(keys[1]).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
    expect(keys[0]).not.toBe("short");
  });

  it("passes through Rx awaiting_prescription orders without payment URLs and gateway degradation", async () => {
    const service = setupSessionService();
    const { cookie } = await createClientSession(service);
    server.use(
      http.post(`${API_BASE}/checkout`, () =>
        HttpResponse.json(
          {
            data: {
              ...ORDER,
              status: "awaiting_prescription",
              paymentUrl: null,
              hasRxLines: true,
              prescriptionStatus: "pending",
            },
            meta: { requestId: "up" },
          },
          { status: 201 },
        ),
      ),
    );
    const rx = await checkoutHandler(
      request("/api/checkout", {
        cookie,
        body: { fulfilmentMethod: "pickup" },
      }),
    );
    expect(rx.status).toBe(201);
    expect((await json(rx)).data).toMatchObject({
      status: "awaiting_prescription",
      paymentUrl: null,
    });

    server.use(
      http.post(`${API_BASE}/checkout`, () =>
        HttpResponse.json(
          {
            error: {
              code: "DEPENDENCY_UNAVAILABLE",
              message: "Payment unavailable.",
              requestId: "up",
            },
          },
          { status: 503 },
        ),
      ),
    );
    const degraded = await checkoutHandler(
      request("/api/checkout", {
        cookie,
        body: { fulfilmentMethod: "pickup" },
      }),
    );
    expect(degraded.status).toBe(503);
    expect((await json(degraded)).error?.code).toBe("DEPENDENCY_UNAVAILABLE");
  });
});
