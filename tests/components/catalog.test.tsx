// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ProductCard,
  ProductDetailView,
  StorefrontView,
} from "@/features/catalog";
import type {
  CatalogFacet,
  CompositeOptionMeta,
  ProductCategoryNode,
  ProductDetail,
  ProductSummary,
  ProductVariant,
  ResolvedProductMedia,
} from "@/features/catalog";

import { server } from "../msw/server";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/store",
  useSearchParams: () => new URLSearchParams(),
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
});

function withQueryClient(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
  );
}

function signedOutSession() {
  server.use(
    http.get("*/api/auth/session", () =>
      HttpResponse.json({
        data: { authenticated: false, user: null },
        meta: { requestId: "req-session" },
      }),
    ),
  );
}

const VARIANT: ProductVariant = {
  id: "var_00000000-0000-4000-8000-000000000001",
  name: "10-25 kg",
  sku: "SKU-HG-10",
  price: "40",
  compareAtPrice: null,
  currency: "GBP",
  availableQuantity: 5,
  stockReserved: 0,
  isDefault: true,
  active: true,
  weightGrams: 100,
  optionValues: [],
};

const OUT_OF_STOCK_VARIANT: ProductVariant = {
  ...VARIANT,
  id: "var_00000000-0000-4000-8000-000000000002",
  name: "25-50 kg",
  sku: "SKU-HG-25",
  availableQuantity: 0,
  isDefault: false,
};

const SUMMARY: ProductSummary = {
  id: "prd_00000000-0000-4000-8000-000000000001",
  categoryId: "pcat_1",
  name: "Heartgard Plus",
  slug: "heartgard-plus",
  summary: "Monthly parasite prevention.",
  productType: "simple",
  isVirtual: false,
  isDownloadable: false,
  requiresPrescription: false,
  featured: false,
  purchasable: true,
  fromPrice: "40",
  currency: "GBP",
  externalUrl: null,
  buttonText: null,
  category: {
    id: "pcat_1",
    name: "Parasite prevention",
    slug: "parasite-prevention",
  },
  primaryImage: null,
};

function makeProduct(overrides: Partial<ProductDetail> = {}): ProductDetail {
  return {
    ...SUMMARY,
    descriptionMd: "**Chewable** monthly prevention.",
    requiresPetClaim: false,
    pricingMode: null,
    published: true,
    facets: { petTypes: ["dog"], lifeStages: [], conditions: [] },
    variants: [VARIANT],
    media: [],
    options: [],
    members: [],
    slots: [],
    ...overrides,
  } as ProductDetail;
}

const MEDIA: ResolvedProductMedia[] = [];
const FACETS: CatalogFacet[] = [
  {
    id: "fct_1",
    facetType: "pet_type",
    value: "dog",
    slug: "dog",
    sortOrder: 1,
    active: true,
  },
];

function renderDetail(
  product: ProductDetail,
  optionMeta: Record<string, CompositeOptionMeta> = {},
) {
  return withQueryClient(
    <ProductDetailView
      product={product}
      media={MEDIA}
      facets={FACETS}
      optionMeta={optionMeta}
      phone="+442071234568"
      phoneHref="tel:+442071234568"
      returnTo={`/store/${product.slug}`}
    />,
  );
}

describe("ProductCard", () => {
  it("links to the product detail page and has no add-to-cart button", () => {
    render(<ProductCard product={SUMMARY} />);
    const links = screen.getAllByRole("link");
    expect(links[0]).toHaveAttribute("href", "/store/heartgard-plus");
    expect(
      screen.queryByRole("button", { name: /add to cart/i }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Heartgard Plus")).toBeInTheDocument();
  });
});

describe("StorefrontView", () => {
  const categories: ProductCategoryNode[] = [
    {
      id: "pcat_1",
      name: "Parasite prevention",
      slug: "parasite-prevention",
      sortOrder: 1,
      productCount: 1,
      children: [],
    },
  ];

  it("renders filter links, active filter chips and pagination", () => {
    render(
      <StorefrontView
        categories={categories}
        facets={FACETS}
        filters={{ petType: "dog" }}
        pathname="/store"
        cards={[{ product: SUMMARY, imageUrl: null }]}
        pagination={{ limit: 12, cursor: "prd_cursor", hasMore: true }}
        phone="+442071234568"
        phoneHref="tel:+442071234568"
      />,
    );
    expect(screen.getByRole("heading", { name: "Shop the store" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Load more products/ })).toHaveAttribute(
      "href",
      "/store?petType=dog&cursor=prd_cursor",
    );
    expect(screen.getByRole("link", { name: "Dog" })).toHaveAttribute(
      "href",
      "/store",
    );
  });

  it("shows an honest empty state with phone fallback", () => {
    render(
      <StorefrontView
        categories={categories}
        facets={FACETS}
        filters={{ q: "nothing" }}
        pathname="/store"
        cards={[]}
        pagination={{ limit: 12, cursor: null, hasMore: false }}
        phone="+442071234568"
        phoneHref="tel:+442071234568"
      />,
    );
    expect(
      screen.getByRole("heading", { name: "No products match these filters" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Call \+442071234568/i }),
    ).toHaveAttribute("href", "tel:+442071234568");
  });
});

describe("ProductDetailView", () => {
  it("renders a simple product with markdown description and sign-in prompt", async () => {
    signedOutSession();
    renderDetail(makeProduct());
    expect(
      screen.getByRole("heading", { name: "Heartgard Plus" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Chewable/)).toBeInTheDocument();
    expect(screen.getByText("10-25 kg")).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.getByRole("link", { name: /Sign in to add to cart/i }),
      ).toHaveAttribute("href", "/login?returnTo=%2Fstore%2Fheartgard-plus"),
    );
  });

  it("disables out-of-stock variants for variable products", async () => {
    signedOutSession();
    renderDetail(
      makeProduct({
        productType: "variable",
        variants: [VARIANT, OUT_OF_STOCK_VARIANT],
      }),
    );
    const outOfStock = screen.getByRole("radio", { name: /25-50 kg/ });
    expect(outOfStock).toBeDisabled();
    expect(screen.getByText("Out of stock")).toBeInTheDocument();
  });

  it("renders composite slots with min/max guidance and derived Rx state", async () => {
    signedOutSession();
    const composite = makeProduct({
      productType: "composite",
      pricingMode: "fixed",
      name: "Wellness Box",
      slug: "wellness-box",
      slots: [
        {
          id: "csl_1",
          name: "Choose your chew",
          description: "Pick one",
          position: 1,
          minSelect: 1,
          maxSelect: 1,
          options: [
            {
              id: "cso_1",
              productId: "prd_2",
              name: "Daily Wellness Chews",
              slug: "daily-wellness-chews",
              variantId: null,
              quantity: 1,
              priceOverride: null,
            },
            {
              id: "cso_2",
              productId: "prd_3",
              name: "Antibiotic Suspension",
              slug: "antibiotic-oral-suspension",
              variantId: "var_abc",
              quantity: 1,
              priceOverride: null,
            },
          ],
        },
      ],
    });
    renderDetail(composite, {
      cso_1: { variantId: "var_wellness", requiresPrescription: false },
      cso_2: { variantId: "var_abc", requiresPrescription: true },
    });
    expect(screen.getByText(/Choose 1/)).toBeInTheDocument();
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: /Antibiotic Suspension/ }));
    expect(screen.getAllByText("Prescription required").length).toBeGreaterThan(0);
    expect(
      screen.getByText(/reviews this order before payment/i),
    ).toBeInTheDocument();
  });

  it("renders grouped and external products without add-to-cart", async () => {
    signedOutSession();
    const grouped = makeProduct({
      productType: "grouped",
      name: "Starter Bundle",
      slug: "starter-bundle",
      purchasable: false,
      members: [
        {
          productId: "prd_member",
          name: "Flea Spot-On",
          slug: "flea-spot-on",
          summary: "Monthly spot-on.",
          fromPrice: "12",
          sortOrder: 1,
        },
      ],
    });
    renderDetail(grouped);
    expect(screen.getByRole("link", { name: /Flea Spot-On/ })).toHaveAttribute(
      "href",
      "/store/flea-spot-on",
    );
    expect(
      screen.queryByRole("button", { name: /add to cart/i }),
    ).not.toBeInTheDocument();
    cleanup();

    const external = makeProduct({
      productType: "external",
      name: "Partner Diet",
      slug: "partner-diet",
      externalUrl: "https://partner.example.test/diet",
      buttonText: "Buy from partner",
      purchasable: false,
    });
    renderDetail(external);
    const link = screen.getByRole("link", { name: /Buy from partner/i });
    expect(link).toHaveAttribute("href", "https://partner.example.test/diet");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("renders virtual and downloadable product notes", async () => {
    signedOutSession();
    renderDetail(
      makeProduct({
        isVirtual: true,
        isDownloadable: true,
        name: "Care Guide",
        slug: "care-guide",
      }),
    );
    expect(screen.getByText("Digital product")).toBeInTheDocument();
    expect(screen.getByText(/order downloads/i)).toBeInTheDocument();
  });

  it("asks for a pet claim before adding a prescription item", async () => {
    server.use(
      http.get("*/api/auth/session", () =>
        HttpResponse.json({
          data: {
            authenticated: true,
            user: {
              id: "usr_1",
              email: "owner@example.test",
              displayName: "Sam Owner",
              kind: "client",
              emailVerified: true,
            },
          },
          meta: { requestId: "req-session" },
        }),
      ),
      http.get("*/api/pets", () =>
        HttpResponse.json({
          data: [
            {
              id: "pet_00000000-0000-4000-8000-000000000001",
              name: "Biscuit",
              species: "dog",
              status: "active",
            },
          ],
          meta: { requestId: "req-pets" },
        }),
      ),
    );
    renderDetail(
      makeProduct({
        requiresPrescription: true,
        requiresPetClaim: true,
        name: "Antibiotic Suspension",
        slug: "antibiotic-suspension",
      }),
    );
    expect(screen.getAllByText("Prescription required").length).toBeGreaterThan(0);
    await waitFor(() =>
      expect(
        screen.getByLabelText(/Which pet is this prescription for/i),
      ).toBeInTheDocument(),
    );
    const addButton = screen.getByRole("button", { name: /Add to cart/i });
    expect(addButton).toBeDisabled();
    const user = userEvent.setup();
    await user.selectOptions(
      screen.getByLabelText(/Which pet is this prescription for/i),
      "pet_00000000-0000-4000-8000-000000000001",
    );
    expect(addButton).toBeEnabled();
  });
});
