// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it } from "vitest";

import { CartPageView } from "@/features/cart";
import type { Cart } from "@/features/cart";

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

afterEach(() => {
  cleanup();
});

function withQueryClient(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
  );
}

const PET_ID = "00000000-0000-4000-8000-000000000002";

const CART: Cart = {
  id: "crt_00000000-0000-4000-8000-000000000001",
  status: "open",
  itemCount: 2,
  subtotal: "58",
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
      requiresPrescription: true,
      quantity: 1,
      unitPrice: "40",
      lineTotal: "40",
      currency: "GBP",
      petId: PET_ID,
      addedAt: "2026-12-20T10:00:00.000Z",
      components: [],
    },
    {
      id: "cit_00000000-0000-4000-8000-000000000002",
      productId: "prd_00000000-0000-4000-8000-000000000002",
      variantId: null,
      name: "Wellness Box",
      slug: "wellness-box",
      variantName: null,
      productType: "composite",
      requiresPrescription: false,
      quantity: 1,
      unitPrice: "18",
      lineTotal: "18",
      currency: "GBP",
      petId: null,
      addedAt: "2026-12-20T10:00:00.000Z",
      components: [
        {
          slotId: "csl_1",
          productId: "prd_3",
          variantId: "var_3",
          quantity: 1,
        },
        {
          slotId: "csl_2",
          productId: "prd_4",
          variantId: "var_4",
          quantity: 1,
        },
      ],
    },
  ],
};

describe("CartPageView", () => {
  it("renders lines, Rx pet chip, bundle label and surfaces STOCK_CHANGED inline", async () => {
    const user = userEvent.setup();
    let patchBody: unknown = null;
    server.use(
      http.get("*/api/cart", () =>
        HttpResponse.json({
          data: CART,
          meta: { requestId: "req-cart" },
        }),
      ),
      http.get("*/api/pets", () =>
        HttpResponse.json({
          data: [
            {
              id: `pet_${PET_ID}`,
              name: "Biscuit",
              species: "dog",
              status: "active",
            },
          ],
          meta: { requestId: "req-pets" },
        }),
      ),
      http.patch("*/api/cart/items", async ({ request }) => {
        patchBody = await request.json();
        return HttpResponse.json(
          {
            error: {
              code: "STOCK_CHANGED",
              message: "Only 1 of this item is available.",
              requestId: "req-stock",
            },
          },
          { status: 409 },
        );
      }),
    );

    withQueryClient(
      <CartPageView phone="+442071234568" phoneHref="tel:+442071234568" />,
    );

    expect(await screen.findByText("Heartgard Plus")).toBeInTheDocument();
    expect(screen.getByText("Wellness Box")).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByText("Pet: Biscuit")).toBeInTheDocument(),
    );
    expect(screen.getByText("Custom bundle (2 items)")).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: "Increase quantity for Heartgard Plus",
      }),
    ).toHaveClass("size-11");

    await user.click(
      screen.getByRole("button", {
        name: "Increase quantity for Heartgard Plus",
      }),
    );
    expect(patchBody).toEqual({ quantity: 2 });
    expect(
      await screen.findByText("Only 1 of this item is available."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Refresh cart" }),
    ).toBeInTheDocument();
  });

  it("removes a line and calls the delete endpoint", async () => {
    const user = userEvent.setup();
    let deleted = false;
    server.use(
      http.get("*/api/cart", () =>
        HttpResponse.json({
          data: deleted
            ? { ...CART, itemCount: 1, items: CART.items.slice(1) }
            : CART,
          meta: { requestId: "req-cart" },
        }),
      ),
      http.get("*/api/pets", () => HttpResponse.json({ data: [] })),
      http.delete("*/api/cart/items", () => {
        deleted = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );

    withQueryClient(
      <CartPageView phone="+442071234568" phoneHref="tel:+442071234568" />,
    );
    await screen.findByText("Heartgard Plus");
    await user.click(
      screen.getByRole("button", { name: "Remove Heartgard Plus from cart" }),
    );
    await waitFor(() => expect(deleted).toBe(true));
    await waitFor(() =>
      expect(screen.queryByText("Heartgard Plus")).not.toBeInTheDocument(),
    );
  });

  it("shows the empty cart state with a store link", async () => {
    server.use(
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
          meta: { requestId: "req-cart" },
        }),
      ),
    );
    withQueryClient(
      <CartPageView phone="+442071234568" phoneHref="tel:+442071234568" />,
    );
    expect(
      await screen.findByRole("heading", { name: "Your cart is empty" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Browse the store" }),
    ).toHaveAttribute("href", "/store");
  });

  it("shows a degraded state with retry and phone when the cart fails", async () => {
    server.use(
      http.get("*/api/cart", () =>
        HttpResponse.json(
          {
            error: {
              code: "UPSTREAM_UNAVAILABLE",
              message: "Service unavailable.",
              requestId: "req-down",
            },
          },
          { status: 503 },
        ),
      ),
    );
    withQueryClient(
      <CartPageView phone="+442071234568" phoneHref="tel:+442071234568" />,
    );
    expect(
      await screen.findByRole("heading", {
        name: "Your cart is temporarily unavailable",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Try again" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Call \+442071234568/i }),
    ).toHaveAttribute("href", "tel:+442071234568");
  });
});
