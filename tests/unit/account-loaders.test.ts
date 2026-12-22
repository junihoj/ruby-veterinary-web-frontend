import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import {
  getMyPets,
  getMySubscriptions,
} from "@/features/account/server";
import { getMyOrders } from "@/features/orders/server";

import { server } from "../msw/server";

const API_BASE = "http://localhost:3000/api/v1";
const CTX = {
  accessToken: "access-token-1",
  requestId: "req-account-1",
  clientIp: "203.0.113.9",
  userAgent: "vitest",
};

const PET = {
  id: "pet_00000000-0000-4000-8000-000000000001",
  name: "Biscuit",
  species: "dog",
  breed: "Beagle",
  status: "active",
};

const SUBSCRIPTION = {
  id: "sub_00000000-0000-4000-8000-000000000001",
  productId: "prd_00000000-0000-4000-8000-000000000001",
  productName: "Heartgard Plus",
  variantId: "var_00000000-0000-4000-8000-000000000001",
  variantName: "10-25 kg",
  petId: "00000000-0000-4000-8000-000000000001",
  frequency: "monthly",
  status: "active",
  nextOrderAt: "2027-01-01T00:00:00.000Z",
  cancelReason: null,
  hasAuthorization: true,
  renewalAttempts: 0,
  nextRetryAt: null,
  lastFailureReason: null,
  activatedAt: "2026-12-01T00:00:00.000Z",
  pausedAt: null,
  cancelledAt: null,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
};

const ORDER = {
  id: "ord_00000000-0000-4000-8000-000000000001",
  status: "fulfilled",
  currency: "GBP",
  subtotal: "40",
  taxTotal: "4",
  shippingTotal: "0",
  grandTotal: "44",
  fulfilmentMethod: "pickup",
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

describe("account server loaders", () => {
  it("forwards auth/request headers to /pets and /subscriptions", async () => {
    const headers: Array<{
      auth: string | null;
      xff: string | null;
      rid: string | null;
    }> = [];
    server.use(
      http.get(`${API_BASE}/pets`, ({ request }) => {
        headers.push({
          auth: request.headers.get("authorization"),
          xff: request.headers.get("x-forwarded-for"),
          rid: request.headers.get("x-request-id"),
        });
        return HttpResponse.json({ data: [PET], meta: { requestId: "up" } });
      }),
      http.get(`${API_BASE}/subscriptions`, () =>
        HttpResponse.json({ data: [SUBSCRIPTION], meta: { requestId: "up" } }),
      ),
    );
    const pets = await getMyPets(CTX);
    const subscriptions = await getMySubscriptions(CTX);
    expect(pets).toEqual([PET]);
    expect(subscriptions).toEqual([SUBSCRIPTION]);
    expect(headers[0]).toEqual({
      auth: "Bearer access-token-1",
      xff: "203.0.113.9",
      rid: "req-account-1",
    });
  });

  it("loads orders with the requested limit and bearer token", async () => {
    let url = "";
    let auth: string | null = null;
    server.use(
      http.get(`${API_BASE}/orders`, ({ request }) => {
        url = request.url;
        auth = request.headers.get("authorization");
        return HttpResponse.json({ data: [ORDER], meta: { requestId: "up" } });
      }),
    );
    const orders = await getMyOrders(CTX, { limit: 5 });
    expect(orders).toEqual([ORDER]);
    expect(url).toContain("limit=5");
    expect(auth).toBe("Bearer access-token-1");
  });
});
