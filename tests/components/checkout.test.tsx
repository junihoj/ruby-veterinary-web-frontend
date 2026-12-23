// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CheckoutPageView, ReturnStatusView } from "@/features/checkout";
import type { CheckoutOrder, Quote } from "@/features/checkout";

import { server } from "../msw/server";

const navigation = vi.hoisted(() => ({ assignLocation: vi.fn() }));

vi.mock("@/shared/lib/navigation", () => ({ assignLocation: navigation.assignLocation }));

const nav = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
  searchParams: new URLSearchParams(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => nav,
  usePathname: () => "/checkout",
  useSearchParams: () => nav.searchParams,
}));

if (typeof globalThis.ResizeObserver === "undefined") {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  globalThis.ResizeObserver =
    ResizeObserverStub as unknown as typeof ResizeObserver;
}

const ORDER_ID = "ord_00000000-0000-4000-8000-000000000001";

function withQueryClient(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
  );
}

const CART = {
  id: "crt_00000000-0000-4000-8000-000000000001",
  status: "open",
  itemCount: 1,
  subtotal: "40",
  currency: "GBP",
  items: [
    {
      id: "cit_00000000-0000-4000-8000-000000000001",
      productId: "prd_00000000-0000-4000-8000-000000000001",
      variantId: "var_00000000-0000-4000-8000-000000000001",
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
    },
  ],
};

const RX_CART = {
  ...CART,
  items: [{ ...CART.items[0], requiresPrescription: true, petId: "00000000-0000-4000-8000-000000000002" }],
};

const QUOTE: Quote = {
  fulfilmentMethod: "ship",
  currency: "GBP",
  subtotal: "40",
  taxTotal: "8",
  shippingTotal: "4.99",
  grandTotal: "52.99",
  lines: [],
  checkoutBlockers: [],
};

function makeOrder(overrides: Partial<CheckoutOrder> = {}): CheckoutOrder {
  return {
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
    paymentUrl: "https://mock-payments.local/checkout/pay_ref",
    hasRxLines: false,
    reservationExpiresAt: "2026-12-21T10:00:00.000Z",
    refundedTotal: "0",
    placedAt: "2026-12-20T10:00:00.000Z",
    updatedAt: "2026-12-20T10:00:00.000Z",
    items: [],
    downloads: [],
    ...overrides,
  } as CheckoutOrder;
}

beforeEach(() => {
  nav.push.mockReset();
  nav.replace.mockReset();
  nav.refresh.mockReset();
  nav.searchParams = new URLSearchParams();
  navigation.assignLocation.mockReset();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function stubQuoteAndCheckout(options: {
  cart?: unknown;
  quote?: (body: Record<string, unknown>) => Quote;
  checkout?: (input: {
    body: Record<string, unknown>;
    key: string | null;
  }) => Response;
}) {
  server.use(
    http.get("*/api/cart", () =>
      HttpResponse.json({
        data: options.cart ?? CART,
        meta: { requestId: "req-cart" },
      }),
    ),
    http.post("*/api/checkout/quote", async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown>;
      const quote = options.quote
        ? options.quote(body)
        : { ...QUOTE, fulfilmentMethod: String(body.fulfilmentMethod ?? "ship") };
      return HttpResponse.json({ data: quote, meta: { requestId: "req-quote" } });
    }),
    http.post("*/api/checkout", async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown>;
      const key = request.headers.get("idempotency-key");
      return options.checkout
        ? options.checkout({ body, key })
        : HttpResponse.json(
            { data: makeOrder(), meta: { requestId: "req-order" } },
            { status: 201 },
          );
    }),
  );
}

async function fillShippingAddress(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/Address line 1/i), "1 Ruby Lane");
  await user.type(screen.getByLabelText(/Town or city/i), "London");
  await user.type(screen.getByLabelText(/Postcode/i), "SW1A 1AA");
  await user.type(screen.getByLabelText(/Country/i), "GB");
}

describe("CheckoutPageView", () => {
  it("renders quote totals, validates shipping address and redirects to hosted payment", async () => {
    const user = userEvent.setup();
    const quoteBodies: Array<Record<string, unknown>> = [];
    const checkoutBodies: Array<{ body: Record<string, unknown>; key: string | null }> = [];
    stubQuoteAndCheckout({
      quote: (body) => {
        quoteBodies.push(body);
        return {
          ...QUOTE,
          fulfilmentMethod: String(body.fulfilmentMethod),
        };
      },
      checkout: (input) => {
        checkoutBodies.push(input);
        return HttpResponse.json(
          { data: makeOrder(), meta: { requestId: "req-order" } },
          { status: 201 },
        );
      },
    });

    withQueryClient(
      <CheckoutPageView
        phone="+442071234568"
        phoneHref="tel:+442071234568"
        clinicAddress="1 Ruby Lane, London"
      />,
    );

    expect(await screen.findByText("Order summary")).toBeInTheDocument();
    await user.click(screen.getByLabelText(/Pick up at the clinic/i));
    await waitFor(() =>
      expect(screen.getByText("£52.99")).toBeInTheDocument(),
    );
    await user.click(screen.getByLabelText(/Ship to my address/i));
    await user.click(screen.getByRole("button", { name: "Place order" }));
    expect(
      await screen.findByText("Enter the first line of the delivery address."),
    ).toBeInTheDocument();
    expect(checkoutBodies).toHaveLength(0);

    await fillShippingAddress(user);
    await waitFor(() =>
      expect(
        quoteBodies.some(
          (body) =>
            body.fulfilmentMethod === "ship" &&
            (body.shippingAddress as { line1?: string })?.line1 ===
              "1 Ruby Lane",
        ),
      ).toBe(true),
    );

    const placeOrder = screen.getByRole("button", { name: "Place order" });
    await waitFor(() => expect(placeOrder).toBeEnabled());
    await user.click(placeOrder);
    await waitFor(() => expect(navigation.assignLocation).toHaveBeenCalledTimes(1));
    expect(navigation.assignLocation).toHaveBeenCalledWith(
      "https://mock-payments.local/checkout/pay_ref",
    );
    expect(checkoutBodies[0]?.key).toMatch(
      /^[0-9a-f-]{8,}$/i,
    );
    expect(checkoutBodies[0]?.body).toMatchObject({
      fulfilmentMethod: "ship",
      shippingAddress: {
        line1: "1 Ruby Lane",
        city: "London",
        postalCode: "SW1A 1AA",
        country: "GB",
      },
    });
  }, 15_000);

  it("shows checkout blockers and supports pickup without an address", async () => {
    const user = userEvent.setup();
    stubQuoteAndCheckout({
      quote: (body) => ({
        ...QUOTE,
        fulfilmentMethod: String(body.fulfilmentMethod),
        checkoutBlockers: [
          {
            code: "PRIMARY_VET_REQUIRED",
            message: "This pet has no current primary veterinarian on file.",
          },
        ],
      }),
    });
    withQueryClient(
      <CheckoutPageView
        phone="+442071234568"
        phoneHref="tel:+442071234568"
        clinicAddress="1 Ruby Lane, London"
      />,
    );
    await screen.findByText("Order summary");
    await user.click(screen.getByLabelText(/Pick up at the clinic/i));
    await screen.findByRole("heading", {
      name: "Before you can place your order",
    });
    expect(
      screen.getByText(
        "This pet has no current primary veterinarian on file.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Place order" }),
    ).toBeDisabled();
    expect(
      screen.getAllByRole("link", { name: /Call \+442071234568/i })[0],
    ).toHaveAttribute("href", "tel:+442071234568");

    expect(
      screen.getByText("Ready for pickup at the clinic"),
    ).toBeInTheDocument();
    expect(screen.getByText("1 Ruby Lane, London")).toBeInTheDocument();
  });

  it("shows the Rx hold notice, verification warning and navigates Rx orders to detail", async () => {
    const user = userEvent.setup();
    const received: Array<{ body: Record<string, unknown>; key: string | null }> = [];
    stubQuoteAndCheckout({
      cart: RX_CART,
      quote: (body) => ({ ...QUOTE, fulfilmentMethod: String(body.fulfilmentMethod) }),
      checkout: (input) => {
        received.push(input);
        return HttpResponse.json(
          {
            data: makeOrder({
              status: "awaiting_prescription",
              paymentUrl: null,
              hasRxLines: true,
              prescriptionStatus: "pending",
            }),
            meta: { requestId: "req-order" },
          },
          { status: 201 },
        );
      },
    });
    withQueryClient(
      <CheckoutPageView
        phone="+442071234568"
        phoneHref="tel:+442071234568"
        emailVerified={false}
      />,
    );
    expect(
      await screen.findByRole("heading", {
        name: "Prescription items need vet approval",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Verify your email to continue" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Verify email address" }),
    ).toHaveAttribute("href", "/verify-email");

    await user.click(screen.getByLabelText(/Pick up at the clinic/i));
    const submit = await screen.findByRole("button", {
      name: "Place order for vet review",
    });
    await waitFor(() => expect(submit).toBeEnabled());
    await user.click(submit);
    await waitFor(() =>
      expect(nav.push).toHaveBeenCalledWith(`/orders/${ORDER_ID}`),
    );
    expect(navigation.assignLocation).not.toHaveBeenCalled();
    expect(received[0]?.body).toEqual({ fulfilmentMethod: "pickup" });
  });

  it("shows a plain-language degraded payment panel and maps verification, conflict and stock errors", async () => {
    const user = userEvent.setup();
    let mode:
      | "degraded"
      | "conflict"
      | "email"
      | "stock" = "degraded";
    const keys: Array<string | null> = [];
    stubQuoteAndCheckout({
      quote: () => ({ ...QUOTE, fulfilmentMethod: "pickup" }),
      checkout: ({ key }) => {
        keys.push(key);
        if (mode === "degraded") {
          return HttpResponse.json(
            {
              error: {
                code: "DEPENDENCY_UNAVAILABLE",
                message: "Payment unavailable.",
                requestId: "req-down",
              },
            },
            { status: 503 },
          );
        }
        if (mode === "conflict") {
          return HttpResponse.json(
            {
              error: {
                code: "IDEMPOTENCY_CONFLICT",
                message: "Conflicting checkout.",
                requestId: "req-conflict",
              },
            },
            { status: 409 },
          );
        }
        if (mode === "email") {
          return HttpResponse.json(
            {
              error: {
                code: "EMAIL_VERIFICATION_REQUIRED",
                message: "Verify your email.",
                requestId: "req-email",
              },
            },
            { status: 422 },
          );
        }
        return HttpResponse.json(
          {
            error: {
              code: "STOCK_CHANGED",
              message: "Stock changed while you were checking out.",
              requestId: "req-stock",
            },
          },
          { status: 409 },
        );
      },
    });
    withQueryClient(
      <CheckoutPageView
        phone="+442071234568"
        phoneHref="tel:+442071234568"
        emailVerified
      />,
    );
    await screen.findByText("Order summary");
    await user.click(screen.getByLabelText(/Pick up at the clinic/i));
    await waitFor(() =>
      expect(screen.getByText("£52.99")).toBeInTheDocument(),
    );
    const submit = screen.getByRole("button", { name: "Place order" });
    await waitFor(() => expect(submit).toBeEnabled());
    await user.click(submit);

    expect(
      await screen.findByRole("heading", {
        name: "Secure payment is temporarily unavailable",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/You have not been charged/i)).toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: /Call \+442071234568/i })[0],
    ).toHaveAttribute("href", "tel:+442071234568");

    mode = "conflict";
    await user.click(screen.getByRole("button", { name: "Try payment again" }));
    expect(
      await screen.findByText(/Your checkout changed while you were placing the order/i),
    ).toBeInTheDocument();
    expect(keys[0]).toBe(keys[1]);
    expect(
      screen.getByRole("button", { name: "Refresh cart and quote" }),
    ).toBeInTheDocument();

    mode = "email";
    const refreshedSubmit = screen.getByRole("button", { name: "Place order" });
    await waitFor(() => expect(refreshedSubmit).toBeEnabled());
    await user.click(refreshedSubmit);
    expect(
      await screen.findByRole("heading", { name: "Verify your email to continue" }),
    ).toBeInTheDocument();

    mode = "stock";
    await user.click(screen.getByRole("button", { name: "Place order" }));
    expect(
      await screen.findByText(/Stock changed while you were checking out/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Refresh cart and quote" }),
    ).toBeInTheDocument();
    expect(keys[2]).not.toBe(keys[1]);
  });
});

describe("ReturnStatusView", () => {
  function stubOrders(
    listOrders: CheckoutOrder[],
    detail: CheckoutOrder[] = [],
  ) {
    const detailCalls: CheckoutOrder[] = [...detail];
    server.use(
      http.get("*/api/orders", () =>
        HttpResponse.json({
          data: listOrders,
          meta: {
            requestId: "req-orders",
            pagination: { limit: 100, cursor: null, hasMore: false },
          },
        }),
      ),
      http.get("*/api/orders/*", () => {
        const next = detailCalls.shift() ?? listOrders[0];
        return HttpResponse.json({ data: next, meta: { requestId: "req-order" } });
      }),
    );
  }

  it("shows a neutral missing-reference state", async () => {
    nav.searchParams = new URLSearchParams();
    withQueryClient(
      <ReturnStatusView phone="+442071234568" phoneHref="tel:+442071234568" />,
    );
    expect(
      await screen.findByRole("heading", {
        name: "We couldn't match this return link to an order",
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View orders" })).toHaveAttribute(
      "href",
      "/orders",
    );
    expect(
      screen.getByRole("link", { name: "Browse the store" }),
    ).toHaveAttribute("href", "/store");
  });

  it("matches a paid order and shows the received state", async () => {
    nav.searchParams = new URLSearchParams("reference=pay_ref");
    const paid = makeOrder({
      status: "paid",
      paymentUrl: null,
      payment: {
        id: "pay_00000000-0000-4000-8000-000000000001",
        gateway: "mock",
        status: "captured",
        amount: "48",
        currency: "GBP",
        gatewayPaymentRef: "pay_ref",
        checkoutUrl: "https://mock-payments.local/checkout/pay_ref",
        refundedAmount: "0",
        failureCode: null,
        failureReason: null,
        capturedAt: "2026-12-20T10:05:00.000Z",
      },
      grandTotal: "48",
    });
    stubOrders([paid], [paid]);
    withQueryClient(
      <ReturnStatusView
        reference="pay_ref"
        phone="+442071234568"
        phoneHref="tel:+442071234568"
      />,
    );
    expect(
      await screen.findByRole("heading", { name: "Payment received" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/£48/)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "View order details" }),
    ).toHaveAttribute("href", `/orders/${ORDER_ID}`);
  });

  it("polls a pending order until the payment is captured", async () => {
    nav.searchParams = new URLSearchParams("reference=pay_ref");
    const pending = makeOrder({
      status: "pending_payment",
      payment: {
        id: "pay_00000000-0000-4000-8000-000000000001",
        gateway: "mock",
        status: "pending",
        amount: "52.99",
        currency: "GBP",
        gatewayPaymentRef: "pay_ref",
        checkoutUrl: "https://mock-payments.local/checkout/pay_ref",
        refundedAmount: "0",
        failureCode: null,
        failureReason: null,
        capturedAt: null,
      },
    });
    const paid: CheckoutOrder = {
      ...pending,
      status: "paid",
      paymentUrl: null,
      payment: {
        ...pending.payment!,
        status: "captured",
        capturedAt: "2026-12-20T10:05:00.000Z",
      },
    };
    stubOrders([pending], [pending, paid]);
    withQueryClient(
      <ReturnStatusView
        reference="pay_ref"
        phone="+442071234568"
        phoneHref="tel:+442071234568"
        pollMs={10}
      />,
    );
    expect(
      await screen.findByRole("heading", { name: "Confirming your payment" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "Payment received" }, { timeout: 4000 }),
    ).toBeInTheDocument();
  }, 15_000);

  it("shows failure, Rx fallback and timeout states honestly", async () => {
    nav.searchParams = new URLSearchParams("reference=pay_ref");
    const failed = makeOrder({
      status: "cancelled",
      paymentUrl: null,
      payment: {
        id: "pay_00000000-0000-4000-8000-000000000001",
        gateway: "mock",
        status: "failed",
        amount: "52.99",
        currency: "GBP",
        gatewayPaymentRef: "pay_ref",
        checkoutUrl: null,
        refundedAmount: "0",
        failureCode: "declined",
        failureReason: "Card declined.",
        capturedAt: null,
      },
    });
    stubOrders([failed], [failed]);
    withQueryClient(
      <ReturnStatusView
        reference="pay_ref"
        phone="+442071234568"
        phoneHref="tel:+442071234568"
      />,
    );
    expect(
      await screen.findByRole("heading", { name: "Payment was not completed" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/You have not been charged/i)).toBeInTheDocument();
    cleanup();

    const rx = makeOrder({
      status: "awaiting_prescription",
      paymentUrl: null,
      hasRxLines: true,
      payment: {
        id: "pay_00000000-0000-4000-8000-000000000001",
        gateway: "mock",
        status: "pending",
        amount: "52.99",
        currency: "GBP",
        gatewayPaymentRef: "pay_ref",
        checkoutUrl: null,
        refundedAmount: "0",
        failureCode: null,
        failureReason: null,
        capturedAt: null,
      },
    });
    stubOrders([rx], [rx]);
    withQueryClient(
      <ReturnStatusView
        reference="pay_ref"
        phone="+442071234568"
        phoneHref="tel:+442071234568"
      />,
    );
    expect(
      await screen.findByRole("heading", {
        name: /awaiting vet approval/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/reviewed by our vet before payment/i)).toBeInTheDocument();
    cleanup();

    stubOrders([], []);
    withQueryClient(
      <ReturnStatusView
        reference="pay_missing"
        phone="+442071234568"
        phoneHref="tel:+442071234568"
        pollMs={10}
        timeoutMs={40}
      />,
    );
    expect(
      await screen.findByRole(
        "heading",
        { name: "We haven't received payment confirmation yet" },
        { timeout: 2000 },
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Check again" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Call \+442071234568/i }),
    ).toHaveAttribute("href", "tel:+442071234568");
  });
});
