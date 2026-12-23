import { http, HttpResponse } from "msw";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  downloadGrantIdSchema,
  orderIdSchema,
  parseOrderListQuery,
} from "@/features/orders";
import {
  downloadUrlHandler,
  orderDetailHandler,
  orderDownloadsHandler,
  orderListHandler,
} from "@/features/orders/server";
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
const GRANT_ID = "dgr_00000000-0000-4000-8000-000000000002";

const CLIENT = {
  id: "user-client-1",
  email: "owner@example.test",
  displayName: "Sam Owner",
  kind: "client" as const,
  roles: ["client"],
  emailVerified: true,
};

const ORDER = {
  id: ORDER_ID,
  status: "paid",
  currency: "GBP",
  subtotal: "40",
  taxTotal: "8",
  shippingTotal: "0",
  grandTotal: "48",
  fulfilmentMethod: "digital",
  shippingAddress: null,
  prescriptionStatus: null,
  paymentUrl: null,
  hasRxLines: false,
  reservationExpiresAt: null,
  refundedTotal: "0",
  placedAt: "2026-12-20T10:00:00.000Z",
  updatedAt: "2026-12-20T10:00:00.000Z",
  items: [],
  downloads: [],
};

const DOWNLOAD_GRANT = {
  grantId: GRANT_ID,
  fileName: "care-guide.pdf",
  fileSizeBytes: 2048,
  mimeType: "application/pdf",
  downloadsUsed: 0,
  maxDownloads: 5,
  remainingDownloads: 5,
  expiresAt: null,
  revoked: false,
};

interface Body {
  data?: unknown;
  meta?: {
    requestId?: string;
    pagination?: { limit: number; cursor: string | null; hasMore: boolean };
  };
  error?: { code: string };
}

async function json(response: Response): Promise<Body> {
  return (await response.json()) as Body;
}

function request(
  path: string,
  options: {
    method?: string;
    cookie?: string;
    origin?: string | null;
  } = {},
): NextRequest {
  const headers = new Headers();
  if (options.origin !== null) headers.set("origin", APP_ORIGIN);
  if (options.cookie) headers.set("cookie", options.cookie);
  return new NextRequest(new URL(path, APP_ORIGIN), {
    method: options.method ?? "GET",
    headers,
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
  const tokens = makeTokenPair("orders", {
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

describe("orders schemas", () => {
  it("validates prefixed ids and list query", () => {
    expect(orderIdSchema.safeParse(ORDER_ID).success).toBe(true);
    expect(orderIdSchema.safeParse("123").success).toBe(false);
    expect(downloadGrantIdSchema.safeParse(GRANT_ID).success).toBe(true);
    expect(downloadGrantIdSchema.safeParse(ORDER_ID).success).toBe(false);
    expect(parseOrderListQuery({ limit: "20", cursor: ORDER_ID }).success).toBe(
      true,
    );
    expect(parseOrderListQuery({ limit: "0" }).success).toBe(false);
    expect(parseOrderListQuery({ cursor: "nope" }).success).toBe(false);
  });
});

describe("orders BFF handlers", () => {
  it("requires auth and returns cursor pagination meta", async () => {
    const noSession = await orderListHandler(
      request("/api/orders?limit=2", { method: "GET" }),
    );
    expect(noSession.status).toBe(401);

    const service = setupSessionService();
    const { cookie, tokens } = await createClientSession(service);
    let auth: string | null = null;
    let queryLimit: string | null = null;
    let queryCursor: string | null = null;
    server.use(
      http.get(`${API_BASE}/orders`, ({ request: req }) => {
        auth = req.headers.get("authorization");
        const search = new URL(req.url).searchParams;
        queryLimit = search.get("limit");
        queryCursor = search.get("cursor");
        return HttpResponse.json({
          data: [ORDER],
          meta: {
            requestId: "up",
            pagination: { limit: 2, cursor: ORDER_ID, hasMore: true },
          },
        });
      }),
    );
    const response = await orderListHandler(
      request(`/api/orders?limit=2&cursor=${ORDER_ID}`, { cookie }),
    );
    expect(response.status).toBe(200);
    expect(auth).toBe(`Bearer ${tokens.accessToken}`);
    expect(queryLimit).toBe("2");
    expect(queryCursor).toBe(ORDER_ID);
    const body = await json(response);
    expect(body.data).toEqual([ORDER]);
    expect(body.meta?.pagination).toEqual({
      limit: 2,
      cursor: ORDER_ID,
      hasMore: true,
    });
    expect(body.meta?.requestId).toBeTruthy();
  });

  it("rejects malformed list query parameters before upstream", async () => {
    const service = setupSessionService();
    const { cookie } = await createClientSession(service);
    let called = false;
    server.use(
      http.get(`${API_BASE}/orders`, () => {
        called = true;
        return HttpResponse.json({ data: [] });
      }),
    );
    const badLimit = await orderListHandler(
      request("/api/orders?limit=0", { cookie }),
    );
    expect(badLimit.status).toBe(422);
    expect((await json(badLimit)).error?.code).toBe("VALIDATION_FAILED");
    const badCursor = await orderListHandler(
      request("/api/orders?cursor=not-a-cursor", { cookie }),
    );
    expect(badCursor.status).toBe(422);
    expect(called).toBe(false);
  });

  it("loads order detail and validates the id param", async () => {
    const service = setupSessionService();
    const { cookie } = await createClientSession(service);
    let seenPath = "";
    server.use(
      http.get(`${API_BASE}/orders/*`, ({ request: req }) => {
        seenPath = new URL(req.url).pathname;
        return HttpResponse.json({ data: ORDER, meta: { requestId: "up" } });
      }),
    );
    const invalid = await orderDetailHandler(
      request("/api/orders/not-an-order", { cookie }),
      { params: Promise.resolve({ id: "not-an-order" }) },
    );
    expect(invalid.status).toBe(422);
    expect(seenPath).toBe("");

    const valid = await orderDetailHandler(
      request(`/api/orders/${ORDER_ID}`, { cookie }),
      { params: Promise.resolve({ id: ORDER_ID }) },
    );
    expect(valid.status).toBe(200);
    expect(seenPath).toBe(`/api/v1/orders/${ORDER_ID}`);
    expect((await json(valid)).data).toEqual(ORDER);
  });

  it("passes upstream 404 through for unknown or foreign orders", async () => {
    const service = setupSessionService();
    const { cookie } = await createClientSession(service);
    server.use(
      http.get(`${API_BASE}/orders/${ORDER_ID}`, () =>
        HttpResponse.json(
          {
            error: {
              code: "RESOURCE_NOT_FOUND",
              message: "Order not found.",
              requestId: "up",
            },
          },
          { status: 404 },
        ),
      ),
    );
    const response = await orderDetailHandler(
      request(`/api/orders/${ORDER_ID}`, { cookie }),
      { params: Promise.resolve({ id: ORDER_ID }) },
    );
    expect(response.status).toBe(404);
    expect((await json(response)).error?.code).toBe("RESOURCE_NOT_FOUND");
  });

  it("lists downloads and issues signed download URLs with CSRF", async () => {
    const service = setupSessionService();
    const { cookie } = await createClientSession(service);
    server.use(
      http.get(`${API_BASE}/orders/${ORDER_ID}/downloads`, () =>
        HttpResponse.json({
          data: [DOWNLOAD_GRANT],
          meta: { requestId: "up" },
        }),
      ),
      http.post(`${API_BASE}/downloads/${GRANT_ID}/url`, () =>
        HttpResponse.json({
          data: {
            grantId: GRANT_ID,
            fileName: "care-guide.pdf",
            url: "https://storage.example.test/signed?x=1",
            expiresIn: 300,
          },
          meta: { requestId: "up" },
        }),
      ),
    );

    const downloads = await orderDownloadsHandler(
      request(`/api/orders/${ORDER_ID}/downloads`, { cookie }),
      { params: Promise.resolve({ id: ORDER_ID }) },
    );
    expect(downloads.status).toBe(200);
    expect((await json(downloads)).data).toEqual([DOWNLOAD_GRANT]);

    const invalid = await orderDownloadsHandler(
      request(`/api/orders/bad/downloads`, { cookie }),
      { params: Promise.resolve({ id: "bad" }) },
    );
    expect(invalid.status).toBe(422);

    const noCsrf = await downloadUrlHandler(
      request(`/api/downloads/${GRANT_ID}/url`, {
        method: "POST",
        cookie,
        origin: null,
      }),
      { params: Promise.resolve({ grantId: GRANT_ID }) },
    );
    expect(noCsrf.status).toBe(403);

    const url = await downloadUrlHandler(
      request(`/api/downloads/${GRANT_ID}/url`, {
        method: "POST",
        cookie,
      }),
      { params: Promise.resolve({ grantId: GRANT_ID }) },
    );
    expect(url.status).toBe(200);
    expect((await json(url)).data).toMatchObject({
      grantId: GRANT_ID,
      url: "https://storage.example.test/signed?x=1",
    });
  });

  it("passes DOWNLOAD_NOT_AVAILABLE through on issue-url", async () => {
    const service = setupSessionService();
    const { cookie } = await createClientSession(service);
    server.use(
      http.post(`${API_BASE}/downloads/${GRANT_ID}/url`, () =>
        HttpResponse.json(
          {
            error: {
              code: "DOWNLOAD_NOT_AVAILABLE",
              message: "This download is no longer available.",
              requestId: "up",
            },
          },
          { status: 403 },
        ),
      ),
    );
    const response = await downloadUrlHandler(
      request(`/api/downloads/${GRANT_ID}/url`, {
        method: "POST",
        cookie,
      }),
      { params: Promise.resolve({ grantId: GRANT_ID }) },
    );
    expect(response.status).toBe(403);
    expect((await json(response)).error?.code).toBe("DOWNLOAD_NOT_AVAILABLE");
  });
});
