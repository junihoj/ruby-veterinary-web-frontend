import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

const meta = { requestId: "msw" };

/**
 * Shared MSW server for unit/component tests. Tests override handlers with
 * `server.use(...)`. Defaults cover the commerce BFF routes with safe empty or
 * unavailable responses; unhandled requests still fail loudly so tests never
 * hit the network accidentally.
 */
export const server = setupServer(
  http.get("*/api/pets", () =>
    HttpResponse.json({ data: [], meta }),
  ),
  http.get("*/api/cart", () =>
    HttpResponse.json({
      data: {
        id: null,
        status: "open",
        itemCount: 0,
        subtotal: "0",
        currency: "GBP",
        items: [],
      },
      meta,
    }),
  ),
  http.post("*/api/checkout/quote", () =>
    HttpResponse.json({
      data: {
        fulfilmentMethod: "ship",
        currency: "GBP",
        subtotal: "0",
        taxTotal: "0",
        shippingTotal: "0",
        grandTotal: "0",
        lines: [],
        checkoutBlockers: [],
      },
      meta,
    }),
  ),
  http.post("*/api/checkout", () =>
    HttpResponse.json(
      {
        data: {
          id: "ord_00000000-0000-4000-8000-000000000001",
          status: "pending_payment",
          currency: "GBP",
          subtotal: "0",
          taxTotal: "0",
          shippingTotal: "0",
          grandTotal: "0",
          fulfilmentMethod: "ship",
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
        },
        meta,
      },
      { status: 201 },
    ),
  ),
  http.get("*/api/orders", () =>
    HttpResponse.json({
      data: [],
      meta: {
        ...meta,
        pagination: { limit: 20, cursor: null, hasMore: false },
      },
    }),
  ),
  http.get("*/api/orders/*/downloads", () =>
    HttpResponse.json({ data: [], meta }),
  ),
  http.post("*/api/downloads/*/url", () =>
    HttpResponse.json(
      {
        error: {
          code: "DOWNLOAD_NOT_AVAILABLE",
          message: "This download is no longer available.",
          requestId: "msw",
        },
      },
      { status: 403 },
    ),
  ),
  http.post("*/api/account/subscriptions", () =>
    HttpResponse.json(
      {
        data: {
          id: "sub_00000000-0000-4000-8000-000000000001",
          status: "active",
        },
        meta,
      },
      { status: 201 },
    ),
  ),
);
