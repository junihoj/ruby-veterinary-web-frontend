// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  AccountNav,
  PetsList,
  SecurityPanels,
  SubscriptionManager,
} from "@/features/account";
import type {
  OwnerPetSummary,
  Subscription,
} from "@/features/account";
import { OrderHistoryList } from "@/features/orders";
import type { OrderSummary } from "@/features/orders";
import { SessionExpiryRedirect } from "@/shared/providers/session-expiry-redirect";
import { SESSION_EXPIRED_EVENT } from "@/shared/lib/session-events";

import { server } from "../msw/server";

const nav = vi.hoisted(() => ({
  replace: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => nav,
  usePathname: () => "/account/pets",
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

afterEach(() => {
  cleanup();
  nav.replace.mockReset();
  nav.refresh.mockReset();
});

function withQueryClient(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false }, queries: { retry: false } },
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

const SUBSCRIPTION: Subscription = {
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

const ORDER: OrderSummary = {
  id: "ord_00000000-0000-4000-8000-000000000001",
  status: "awaiting_prescription",
  currency: "GBP",
  subtotal: "40",
  taxTotal: "4",
  shippingTotal: "0",
  grandTotal: "44",
  fulfilmentMethod: "pickup",
  shippingAddress: null,
  prescriptionStatus: "pending",
  paymentUrl: null,
  hasRxLines: true,
  reservationExpiresAt: null,
  refundedTotal: "0",
  placedAt: "2026-12-20T10:00:00.000Z",
  updatedAt: "2026-12-20T10:00:00.000Z",
  items: [
    {
      id: "oit_00000000-0000-4000-8000-000000000001",
      productId: "prd_00000000-0000-4000-8000-000000000001",
      variantId: null,
      name: "Heartgard Plus",
      quantity: 1,
      unitPrice: "40",
      lineTotal: "40",
      petId: null,
      components: [],
    },
  ],
  downloads: [],
};

describe("SessionExpiryRedirect", () => {
  it("redirects protected 401s to login with the current path and reason", async () => {
    window.history.replaceState({}, "", "/account/security?tab=data");
    withQueryClient(<SessionExpiryRedirect />);
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    await waitFor(() =>
      expect(nav.replace).toHaveBeenCalledWith(
        "/login?returnTo=%2Faccount%2Fsecurity%3Ftab%3Ddata&reason=session-expired",
      ),
    );
  });
});

describe("AccountNav", () => {
  it("marks the active route with aria-current and shows the help phone", () => {
    render(
      <AccountNav phone="+442071234568" phoneHref="tel:+442071234568" />,
    );
    expect(screen.getByRole("link", { name: "My pets" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Dashboard" })).not.toHaveAttribute(
      "aria-current",
    );
    expect(
      screen.getByRole("link", { name: /Call \+442071234568/i }),
    ).toHaveAttribute("href", "tel:+442071234568");
  });
});

describe("PetsList", () => {
  it("renders an honest read-only empty state with clinic phone fallback", () => {
    render(
      <PetsList
        pets={[]}
        phone="+442071234568"
        phoneHref="tel:+442071234568"
      />,
    );
    expect(
      screen.getByRole("heading", { name: "No pets on your account yet" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Call \+442071234568/i }),
    ).toHaveAttribute("href", "tel:+442071234568");
  });

  it("renders pet cards from supported summary fields", () => {
    render(
      <PetsList
        pets={[PET]}
        phone="+442071234568"
        phoneHref="tel:+442071234568"
      />,
    );
    expect(screen.getByRole("heading", { name: "Biscuit" })).toBeInTheDocument();
    expect(screen.getByText(/Dog · Beagle/)).toBeInTheDocument();
  });
});

describe("OrderHistoryList", () => {
  it("renders order summary, status and Rx badges", () => {
    render(
      <OrderHistoryList
        orders={[ORDER]}
        phone="+442071234568"
        phoneHref="tel:+442071234568"
      />,
    );
    expect(screen.getByText(ORDER.id)).toBeInTheDocument();
    expect(screen.getByText("Awaiting vet approval")).toBeInTheDocument();
    expect(screen.getByText("Rx pending review")).toBeInTheDocument();
    expect(screen.getByText(/1 × Heartgard Plus/)).toBeInTheDocument();
  });

  it("renders an empty state with phone fallback", () => {
    render(
      <OrderHistoryList
        orders={[]}
        phone="+442071234568"
        phoneHref="tel:+442071234568"
      />,
    );
    expect(
      screen.getByRole("heading", { name: "No orders yet" }),
    ).toBeInTheDocument();
  });
});

describe("SubscriptionManager", () => {
  it("pauses a subscription, announces success and refreshes the page", async () => {
    const user = userEvent.setup();
    server.use(
      http.patch("*/api/account/subscriptions/*", async ({ request }) => {
        const body = (await request.json()) as { status: string };
        return HttpResponse.json({
          data: { ...SUBSCRIPTION, status: body.status },
          meta: { requestId: "req-1" },
        });
      }),
    );
    withQueryClient(
      <SubscriptionManager
        subscriptions={[SUBSCRIPTION]}
        pets={[PET]}
        phone="+442071234568"
        phoneHref="tel:+442071234568"
      />,
    );
    expect(screen.getByText("Heartgard Plus")).toBeInTheDocument();
    expect(screen.getByText(/for Biscuit/)).toBeInTheDocument();
    expect(screen.getByText("Every month")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Pause" }));
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Subscription paused.",
      ),
    );
    expect(nav.refresh).toHaveBeenCalled();
  });

  it("opens the accessible cancel dialog and explains disabled resume", async () => {
    const user = userEvent.setup();
    const pausedWithoutAuth = {
      ...SUBSCRIPTION,
      status: "paused",
      hasAuthorization: false,
    };
    withQueryClient(
      <SubscriptionManager
        subscriptions={[pausedWithoutAuth]}
        pets={[PET]}
        phone="+442071234568"
        phoneHref="tel:+442071234568"
      />,
    );
    expect(screen.getByRole("button", { name: "Resume" })).toBeDisabled();
    await user.click(
      screen.getByRole("button", { name: "Cancel subscription" }),
    );
    expect(
      screen.getByRole("dialog", {
        name: /Cancel Heartgard Plus subscription/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Keep subscription" }),
    ).toBeInTheDocument();
  });
});

describe("SecurityPanels", () => {
  it("resends verification and shows neutral success feedback", async () => {
    const user = userEvent.setup();
    server.use(
      http.post("*/api/auth/resend-verification", () =>
        HttpResponse.json(
          { data: { status: "accepted" }, meta: { requestId: "req-1" } },
          { status: 202 },
        ),
      ),
    );
    withQueryClient(
      <SecurityPanels
        email="owner@example.test"
        emailVerified={false}
        phone="+442071234568"
        phoneHref="tel:+442071234568"
      />,
    );
    await user.click(
      screen.getByRole("button", { name: "Resend verification email" }),
    );
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Verification email requested",
      ),
    );
  });

  it("requires acknowledgement before submitting deletion and redirects on success", async () => {
    const user = userEvent.setup();
    server.use(
      http.post("*/api/account/deletion-request", () =>
        HttpResponse.json(
          { data: { status: "requested" }, meta: { requestId: "req-2" } },
          { status: 202 },
        ),
      ),
    );
    withQueryClient(
      <SecurityPanels
        email="owner@example.test"
        emailVerified={true}
        phone="+442071234568"
        phoneHref="tel:+442071234568"
      />,
    );
    await user.click(
      screen.getByRole("button", { name: "Request account deletion" }),
    );
    const dialog = screen.getByRole("dialog", {
      name: "Request account deletion?",
    });
    const confirm = within(dialog).getByRole("button", {
      name: "Request account deletion",
    });
    expect(confirm).toBeDisabled();
    await user.click(within(dialog).getByRole("checkbox"));
    expect(confirm).toBeEnabled();
    await user.click(confirm);
    await waitFor(() =>
      expect(nav.replace).toHaveBeenCalledWith(
        "/account/deletion-requested",
      ),
    );
  });
});
