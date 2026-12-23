import { http, HttpResponse } from "msw";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  addCartItemSchema,
  updateCartItemSchema,
} from "@/features/cart";
import {
  cartAddItemHandler,
  cartClearHandler,
  cartGetHandler,
  cartRemoveItemHandler,
  cartUpdateItemHandler,
} from "@/features/cart/server";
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
const ITEM_ID = "cit_00000000-0000-4000-8000-000000000001";
const VARIANT_ID = "var_00000000-0000-4000-8000-000000000001";

const CLIENT = {
  id: "user-client-1",
  email: "owner@example.test",
  displayName: "Sam Owner",
  kind: "client" as const,
  roles: ["client"],
  emailVerified: true,
};

const CART = {
  id: "crt_00000000-0000-4000-8000-000000000001",
  status: "open",
  itemCount: 1,
  subtotal: "40",
  currency: "GBP",
  items: [],
};

const ITEM = {
  id: ITEM_ID,
  productId: "prd_00000000-0000-4000-8000-000000000001",
  variantId: VARIANT_ID,
  name: "Heartgard Plus",
  slug: "heartgard-plus",
  variantName: "10-25 kg",
  productType: "variable",
  requiresPrescription: false,
  quantity: 1,
  unitPrice: "40",
  lineTotal: "40",
  currency: "GBP",
  petId: null,
  addedAt: "2026-12-20T10:00:00.000Z",
  components: [],
};

interface Body {
  data?: unknown;
  error?: { code: string; message: string };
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
  });
  setSessionServiceForTests(service);
  return service;
}

async function createClientSession(service: SessionService) {
  const tokens = makeTokenPair("cart", {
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

describe("cart schemas", () => {
  it("rejects card fields and missing identifiers", () => {
    expect(
      addCartItemSchema.safeParse({
        variantId: VARIANT_ID,
        quantity: 1,
        cardNumber: "4242",
      }).success,
    ).toBe(false);
    expect(addCartItemSchema.safeParse({ quantity: 1 }).success).toBe(false);
    expect(
      addCartItemSchema.safeParse({
        components: [
          {
            slotId: "csl_1",
            productId: "prd_1",
            variantId: VARIANT_ID,
            quantity: 1,
          },
        ],
        quantity: 1,
      }).success,
    ).toBe(true);
    expect(updateCartItemSchema.safeParse({ quantity: 0 }).success).toBe(true);
    expect(updateCartItemSchema.safeParse({ quantity: 1000 }).success).toBe(
      false,
    );
  });
});

describe("cart BFF handlers", () => {
  it("requires a client session and CSRF for mutations", async () => {
    const noSession = await cartGetHandler(
      request("/api/cart", { method: "GET" }),
    );
    expect(noSession.status).toBe(401);
    expect((await json(noSession)).error?.code).toBe("UNAUTHENTICATED");

    const service = setupSessionService();
    const { cookie } = await createClientSession(service);
    const noCsrf = await cartAddItemHandler(
      request("/api/cart/items", {
        cookie,
        origin: null,
        body: { variantId: VARIANT_ID, quantity: 1 },
      }),
    );
    expect(noCsrf.status).toBe(403);
    expect((await json(noCsrf)).error?.code).toBe("CSRF_REJECTED");
  });

  it("loads the cart with the session bearer token", async () => {
    const service = setupSessionService();
    const { cookie, tokens } = await createClientSession(service);
    let auth: string | null = null;
    server.use(
      http.get(`${API_BASE}/cart`, ({ request: req }) => {
        auth = req.headers.get("authorization");
        return HttpResponse.json({ data: CART, meta: { requestId: "up" } });
      }),
    );
    const response = await cartGetHandler(
      request("/api/cart", { method: "GET", cookie }),
    );
    expect(response.status).toBe(200);
    expect(auth).toBe(`Bearer ${tokens.accessToken}`);
    expect((await json(response)).data).toEqual(CART);
  });

  it("forwards add-item payloads and returns 201", async () => {
    const service = setupSessionService();
    const { cookie } = await createClientSession(service);
    let body: unknown = null;
    server.use(
      http.post(`${API_BASE}/cart/items`, async ({ request: req }) => {
        body = await req.json();
        return HttpResponse.json(
          { data: ITEM, meta: { requestId: "up" } },
          { status: 201 },
        );
      }),
    );
    const response = await cartAddItemHandler(
      request("/api/cart/items", {
        cookie,
        body: { variantId: VARIANT_ID, quantity: 2, petId: "pet_1" },
      }),
    );
    expect(response.status).toBe(201);
    expect(body).toEqual({
      variantId: VARIANT_ID,
      quantity: 2,
      petId: "pet_1",
    });
  });

  it("validates itemId query params before upstream", async () => {
    const service = setupSessionService();
    const { cookie } = await createClientSession(service);
    let called = false;
    server.use(
      http.patch(`${API_BASE}/cart/items*`, () => {
        called = true;
        return HttpResponse.json({ data: CART });
      }),
      http.delete(`${API_BASE}/cart/items*`, () => {
        called = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const update = await cartUpdateItemHandler(
      request("/api/cart/items?itemId=bad", {
        method: "PATCH",
        cookie,
        body: { quantity: 2 },
      }),
    );
    expect(update.status).toBe(422);
    expect((await json(update)).error?.code).toBe("VALIDATION_FAILED");
    const remove = await cartRemoveItemHandler(
      request("/api/cart/items", { method: "DELETE", cookie }),
    );
    expect(remove.status).toBe(422);
    expect(called).toBe(false);
  });

  it("updates, removes and clears lines and passes upstream errors through", async () => {
    const service = setupSessionService();
    const { cookie } = await createClientSession(service);
    server.use(
      http.patch(`${API_BASE}/cart/items`, async ({ request: req }) => {
        expect(new URL(req.url).searchParams.get("itemId")).toBe(ITEM_ID);
        return HttpResponse.json({ data: CART, meta: { requestId: "up" } });
      }),
      http.delete(`${API_BASE}/cart/items`, () =>
        new HttpResponse(null, { status: 204 }),
      ),
      http.delete(`${API_BASE}/cart`, () =>
        new HttpResponse(null, { status: 204 }),
      ),
    );
    const updated = await cartUpdateItemHandler(
      request(`/api/cart/items?itemId=${ITEM_ID}`, {
        method: "PATCH",
        cookie,
        body: { quantity: 2 },
      }),
    );
    expect(updated.status).toBe(200);
    const removed = await cartRemoveItemHandler(
      request(`/api/cart/items?itemId=${ITEM_ID}`, {
        method: "DELETE",
        cookie,
      }),
    );
    expect(removed.status).toBe(204);

    const cleared = await cartClearHandler(
      request("/api/cart", { method: "DELETE", cookie }),
    );
    expect(cleared.status).toBe(204);

    server.use(
      http.patch(`${API_BASE}/cart/items`, () =>
        HttpResponse.json(
          {
            error: {
              code: "STOCK_CHANGED",
              message: "Only 1 available.",
              requestId: "up",
            },
          },
          { status: 409 },
        ),
      ),
    );
    const stock = await cartUpdateItemHandler(
      request(`/api/cart/items?itemId=${ITEM_ID}`, {
        method: "PATCH",
        cookie,
        body: { quantity: 3 },
      }),
    );
    expect(stock.status).toBe(409);
    expect((await json(stock)).error?.code).toBe("STOCK_CHANGED");
  });
});
