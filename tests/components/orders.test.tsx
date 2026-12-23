// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { OwnerPetSummary } from "@/features/account";
import {
  OrderDetailView,
  OrderFulfilmentPanel,
  OrderHistoryList,
} from "@/features/orders";
import type { OrderSummary } from "@/features/orders";

import { server } from "../msw/server";

if (typeof globalThis.ResizeObserver === "undefined") {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  globalThis.ResizeObserver =
    ResizeObserverStub as unknown as typeof ResizeObserver;
}

const navigation = vi.hoisted(() => ({ assignLocation: vi.fn() }));

vi.mock("@/shared/lib/navigation", () => ({ assignLocation: navigation.assignLocation }));

const ORDER_ID = "ord_00000000-0000-4000-8000-000000000001";
const ORDER_2_ID = "ord_00000000-0000-4000-8000-000000000002";
const GRANT_ID = "dgr_00000000-0000-4000-8000-000000000003";

function withQueryClient(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
  );
}

const PET: OwnerPetSummary = {
  id: "pet_00000000-0000-4000-8000-000000000001",
  name: "Biscuit",
  species: "dog",
  breed: "Beagle",
  status: "active",
};

function makeOrder(overrides: Partial<OrderSummary> = {}): OrderSummary {
  return {
    id: ORDER_ID,
    status: "paid",
    currency: "GBP",
    subtotal: "40",
    taxTotal: "8",
    shippingTotal: "0",
    grandTotal: "48",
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
    fulfilment: null,
    payment: null,
    downloads: [],
    ...overrides,
  } as OrderSummary;
}

const PAID_PAYMENT = {
  id: "pay_00000000-0000-4000-8000-000000000001",
  gateway: "mock",
  status: "captured",
  amount: "48",
  currency: "GBP",
  gatewayPaymentRef: "pay_ref",
  checkoutUrl: null,
  refundedAmount: "0",
  failureCode: null,
  failureReason: null,
  capturedAt: "2026-12-20T10:05:00.000Z",
};

beforeEach(() => {
  navigation.assignLocation.mockReset();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("OrderHistoryList load more", () => {
  it("appends the next page and supports error retry", async () => {
    const user = userEvent.setup();
    let fail = true;
    const second = makeOrder({
      id: ORDER_2_ID,
      status: "fulfilled",
      items: [
        {
          id: "oit_2",
          productId: "prd_2",
          variantId: null,
          name: "Flea Spot-On",
          quantity: 1,
          unitPrice: "12",
          lineTotal: "12",
          petId: null,
          components: [],
        },
      ],
    });
    server.use(
      http.get("*/api/orders", ({ request }) => {
        expect(new URL(request.url).searchParams.get("cursor")).toBe(ORDER_ID);
        if (fail) {
          return HttpResponse.json(
            {
              error: {
                code: "UPSTREAM_UNAVAILABLE",
                message: "Orders temporarily unavailable.",
                requestId: "req-orders",
              },
            },
            { status: 503 },
          );
        }
        return HttpResponse.json({
          data: [second],
          meta: {
            requestId: "req-orders",
            pagination: { limit: 20, cursor: null, hasMore: false },
          },
        });
      }),
    );

    render(
      <OrderHistoryList
        orders={[makeOrder({ items: [] })]}
        pagination={{ limit: 1, cursor: ORDER_ID, hasMore: true }}
        phone="+442071234568"
        phoneHref="tel:+442071234568"
      />,
    );
    expect(
      screen.getAllByRole("link", { name: ORDER_ID })[0],
    ).toHaveAttribute("href", `/orders/${ORDER_ID}`);

    await user.click(
      screen.getByRole("button", { name: "Load more orders" }),
    );
    expect(
      await screen.findByText(/Orders temporarily unavailable/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Try again" }),
    ).toBeInTheDocument();

    fail = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(/Flea Spot-On/)).toBeInTheDocument();
    expect(screen.getByText(ORDER_2_ID)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Load more orders" }),
    ).not.toBeInTheDocument();
  });
});

describe("OrderDetailView payment states", () => {
  it("shows awaiting vet approval without a payment button", () => {
    render(
      <OrderDetailView
        order={makeOrder({
          status: "awaiting_prescription",
          hasRxLines: true,
          prescriptionStatus: "pending",
          items: [],
        })}
        phone="+442071234568"
        phoneHref="tel:+442071234568"
      />,
    );
    expect(
      screen.getByRole("heading", { name: "Awaiting vet approval" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/reviewed by our vet before payment/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Pay now" }),
    ).not.toBeInTheDocument();
  });

  it("shows a safe Pay now link for awaiting-payment orders", () => {
    render(
      <OrderDetailView
        order={makeOrder({
          status: "awaiting_payment",
          paymentUrl: "https://mock-payments.local/checkout/pay_ref",
          items: [],
        })}
        phone="+442071234568"
        phoneHref="tel:+442071234568"
      />,
    );
    const pay = screen.getByRole("link", { name: "Pay now" });
    expect(pay).toHaveAttribute(
      "href",
      "https://mock-payments.local/checkout/pay_ref",
    );
    expect(pay).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("shows paid, failed and refunded states with no fake receipt/print/reorder UI", () => {
    render(
      <OrderDetailView
        order={makeOrder({
          status: "paid",
          payment: PAID_PAYMENT,
          items: [],
        })}
        phone="+442071234568"
        phoneHref="tel:+442071234568"
      />,
    );
    expect(
      screen.getByRole("heading", { name: "Payment received" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Captured")).toBeInTheDocument();
    expect(screen.getAllByText("£48").length).toBeGreaterThan(0);
    expect(
      screen.queryByRole("button", { name: /print|receipt|reorder/i }),
    ).not.toBeInTheDocument();
    cleanup();

    render(
      <OrderDetailView
        order={makeOrder({
          status: "cancelled",
          payment: {
            ...PAID_PAYMENT,
            status: "failed",
            capturedAt: null,
            failureReason: "Card declined.",
          },
          items: [],
        })}
        phone="+442071234568"
        phoneHref="tel:+442071234568"
      />,
    );
    expect(
      screen.getByRole("heading", { name: "Payment was not completed" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/You have not been charged/i)).toBeInTheDocument();
    expect(screen.getByText(/Card declined/i)).toBeInTheDocument();
    cleanup();

    render(
      <OrderDetailView
        order={makeOrder({
          status: "refunded",
          refundedTotal: "48",
          payment: { ...PAID_PAYMENT, status: "refunded" },
          items: [],
        })}
        phone="+442071234568"
        phoneHref="tel:+442071234568"
      />,
    );
    expect(
      screen.getByRole("heading", { name: "Order refunded" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Refunded amount: £48/i)).toBeInTheDocument();
  });
});

describe("OrderFulfilmentPanel", () => {
  it("renders tracking links, pickup details and timestamps", () => {
    render(
      <OrderFulfilmentPanel
        order={makeOrder({
          fulfilmentMethod: "ship",
          shippingAddress: {
            line1: "1 Ruby Lane",
            city: "London",
            postalCode: "SW1A 1AA",
            country: "GB",
          } as unknown as OrderSummary["shippingAddress"],
          fulfilment: {
            id: "ful_1",
            method: "ship",
            status: "shipped",
            carrier: "ParcelForce",
            trackingNumber: "PF123",
            trackingUrl: "https://track.example.test/PF123",
            pickupCode: null,
            collectedBy: null,
            pickupVerified: false,
            estimatedReadyAt: null,
            packedAt: "2026-12-20T11:00:00.000Z",
            shippedAt: "2026-12-20T12:00:00.000Z",
            readyAt: null,
            pickedUpAt: null,
            completedAt: null,
          },
        })}
      />,
    );
    expect(screen.getByText("Delivery")).toBeInTheDocument();
    expect(screen.getAllByText("Shipped").length).toBeGreaterThan(0);
    expect(screen.getByText("ParcelForce")).toBeInTheDocument();
    expect(screen.getByText("PF123")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Track parcel/i }),
    ).toHaveAttribute("href", "https://track.example.test/PF123");
    expect(screen.getByText("1 Ruby Lane")).toBeInTheDocument();
    cleanup();

    render(
      <OrderFulfilmentPanel
        order={makeOrder({
          fulfilmentMethod: "pickup",
          fulfilment: {
            id: "ful_2",
            method: "pickup",
            status: "ready_for_pickup",
            carrier: null,
            trackingNumber: null,
            trackingUrl: null,
            pickupCode: "PICK42",
            collectedBy: "Sam Owner",
            pickupVerified: true,
            estimatedReadyAt: "2026-12-20T14:00:00.000Z",
            packedAt: null,
            shippedAt: null,
            readyAt: "2026-12-20T13:00:00.000Z",
            pickedUpAt: "2026-12-20T15:00:00.000Z",
            completedAt: null,
          },
        })}
      />,
    );
    expect(screen.getByText("PICK42")).toBeInTheDocument();
    expect(screen.getByText(/Pickup verified/i)).toBeInTheDocument();
    expect(screen.getByText(/Ready for pickup/i)).toBeInTheDocument();
  });
});

describe("downloads and auto-refill", () => {
  it("issues a signed download URL, navigates and refreshes remaining counts", async () => {
    const user = userEvent.setup();
    let listCalls = 0;
    let urlCalls = 0;
    server.use(
      http.get("*/api/orders/*/downloads", () => {
        listCalls += 1;
        return HttpResponse.json({
          data: [
            {
              grantId: GRANT_ID,
              fileName: "care-guide.pdf",
              fileSizeBytes: 2048,
              mimeType: "application/pdf",
              downloadsUsed: listCalls === 1 ? 0 : 1,
              maxDownloads: 5,
              remainingDownloads: listCalls === 1 ? 5 : 4,
              expiresAt: null,
              revoked: false,
            },
          ],
          meta: { requestId: "req-downloads" },
        });
      }),
      http.post("*/api/downloads/*/url", () => {
        urlCalls += 1;
        return HttpResponse.json({
          data: {
            grantId: GRANT_ID,
            fileName: "care-guide.pdf",
            url: "https://storage.example.test/signed-download",
            expiresIn: 300,
          },
          meta: { requestId: "req-url" },
        });
      }),
    );
    withQueryClient(
      <OrderDetailView
        order={makeOrder({
          fulfilmentMethod: "digital",
          downloads: [
            {
              id: GRANT_ID,
              productId: "prd_1",
              downloadsUsed: 0,
              maxDownloads: 5,
              expiresAt: null,
              revoked: false,
            },
          ],
        })}
        phone="+442071234568"
        phoneHref="tel:+442071234568"
      />,
    );
    expect(await screen.findByText("care-guide.pdf")).toBeInTheDocument();
    expect(screen.getByText(/5 of 5 downloads remaining/)).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Download care-guide.pdf" }),
    );
    await waitFor(() => expect(urlCalls).toBe(1));
    await waitFor(() =>
      expect(navigation.assignLocation).toHaveBeenCalledWith(
        "https://storage.example.test/signed-download",
      ),
    );
    expect(
      await screen.findByText(/4 of 5 downloads remaining/),
    ).toBeInTheDocument();
  });

  it("shows DOWNLOAD_NOT_AVAILABLE plainly with phone support", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("*/api/orders/*/downloads", () =>
        HttpResponse.json({
          data: [
            {
              grantId: GRANT_ID,
              fileName: "care-guide.pdf",
              fileSizeBytes: 2048,
              mimeType: "application/pdf",
              downloadsUsed: 0,
              maxDownloads: 5,
              remainingDownloads: 5,
              expiresAt: null,
              revoked: false,
            },
          ],
          meta: { requestId: "req-downloads" },
        }),
      ),
      http.post("*/api/downloads/*/url", () =>
        HttpResponse.json(
          {
            error: {
              code: "DOWNLOAD_NOT_AVAILABLE",
              message: "This download is no longer available.",
              requestId: "req-url",
            },
          },
          { status: 403 },
        ),
      ),
    );
    withQueryClient(
      <OrderDetailView
        order={makeOrder({
          fulfilmentMethod: "digital",
          downloads: [
            {
              id: GRANT_ID,
              productId: "prd_1",
              downloadsUsed: 0,
              maxDownloads: 5,
              expiresAt: null,
              revoked: false,
            },
          ],
        })}
        phone="+442071234568"
        phoneHref="tel:+442071234568"
      />,
    );
    expect(await screen.findByText("care-guide.pdf")).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Download care-guide.pdf" }),
    );
    expect(
      await screen.findByText(/This download is no longer available/i),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: /Call \+442071234568/i })[0],
    ).toHaveAttribute("href", "tel:+442071234568");
  });

  it("gates consent, submits sourceOrderId/consent and maps eligibility errors", async () => {
    const user = userEvent.setup();
    let received: unknown = null;
    let mode: "ok" | "error" = "ok";
    server.use(
      http.post("*/api/account/subscriptions", async ({ request }) => {
        received = await request.json();
        if (mode === "error") {
          return HttpResponse.json(
            {
              error: {
                code: "SUBSCRIPTION_NOT_ALLOWED_FOR_RX",
                message: "Prescription items cannot be auto-refilled.",
                requestId: "req-sub",
              },
            },
            { status: 422 },
          );
        }
        return HttpResponse.json(
          { data: { id: "sub_1", status: "active" }, meta: { requestId: "req-sub" } },
          { status: 201 },
        );
      }),
    );
    const order = makeOrder({
      status: "paid",
      items: [
        {
          id: "oit_1",
          productId: "prd_1",
          variantId: "var_00000000-0000-4000-8000-000000000001",
          name: "Heartgard Plus",
          quantity: 1,
          unitPrice: "40",
          lineTotal: "40",
          petId: "00000000-0000-4000-8000-000000000001",
          components: [],
        },
      ],
    });
    withQueryClient(
      <OrderDetailView
        order={order}
        pets={[PET]}
        phone="+442071234568"
        phoneHref="tel:+442071234568"
      />,
    );
    expect(
      screen.getByRole("heading", { name: "Set up auto-refill" }),
    ).toBeInTheDocument();
    const submit = screen.getByRole("button", { name: "Start auto-refill" });
    expect(submit).toBeDisabled();
    await user.click(
      screen.getByLabelText(/Yes, I agree to recurring auto-refill orders/i),
    );
    await user.click(screen.getByLabelText("Every 3 months"));
    await user.click(screen.getByLabelText("Biscuit"));
    expect(submit).toBeEnabled();
    await user.click(submit);
    await waitFor(() =>
      expect(
        screen.getByText(/Auto-refill started/i),
      ).toBeInTheDocument(),
    );
    expect(received).toEqual({
      variantId: "var_00000000-0000-4000-8000-000000000001",
      frequency: "quarterly",
      petId: PET.id,
      sourceOrderId: ORDER_ID,
      consent: true,
    });
    expect(
      screen.getByRole("link", { name: "View subscriptions" }),
    ).toHaveAttribute("href", "/account/subscriptions");

    mode = "error";
    await user.click(
      screen.getByLabelText(/Yes, I agree to recurring auto-refill orders/i),
    );
    await user.click(screen.getByRole("button", { name: "Start auto-refill" }));
    expect(
      await screen.findByText(/isn't eligible for auto-refill/i),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(/physical, non-prescription items only/i).length,
    ).toBeGreaterThan(0);
  });
});
