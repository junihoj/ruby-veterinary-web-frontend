import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import {
  buildProductFacetLinks,
  buildStoreHref,
  facetDisplayLabel,
  mapStoreFiltersToApi,
  parseStoreSearchParams,
} from "@/features/catalog";
import type { CatalogFacet, ProductMedia } from "@/features/catalog";
import {
  getProductBySlug,
  listFacets,
  listProducts,
  mediaIdFromUrl,
  resolveProductMedia,
} from "@/features/catalog/server";
import { isNotFoundError } from "@/shared/api/errors";

import { server } from "../msw/server";

const API_BASE = "http://localhost:3000/api/v1";

const FACETS: CatalogFacet[] = [
  {
    id: "fct_1",
    facetType: "pet_type",
    value: "dog",
    slug: "dog",
    sortOrder: 1,
    active: true,
  },
  {
    id: "fct_2",
    facetType: "life_stage",
    value: "senior",
    slug: "senior",
    sortOrder: 1,
    active: true,
  },
  {
    id: "fct_3",
    facetType: "health_condition",
    value: "joint_support",
    slug: "joint-support",
    sortOrder: 1,
    active: true,
  },
];

describe("catalog filter and URL helpers", () => {
  it("parses only valid storefront search params", () => {
    const filters = parseStoreSearchParams({
      category: "Dogs",
      petType: "dog",
      lifeStage: "not valid!",
      condition: ["joint-support", "ignored"],
      q: "  dental   sticks ",
      cursor: "ord_cursor_123",
    });
    expect(filters).toEqual({
      category: "dogs",
      petType: "dog",
      condition: "joint-support",
      q: "dental sticks",
      cursor: "ord_cursor_123",
    });
  });

  it("maps facet slugs to API values and drops unknown slugs", () => {
    const api = mapStoreFiltersToApi(
      {
        category: "dogs",
        petType: "dog",
        lifeStage: "puppy",
        condition: "joint-support",
        q: "chews",
      },
      FACETS,
    );
    expect(api).toEqual({
      category: "dogs",
      petType: "dog",
      condition: "joint_support",
      q: "chews",
    });
  });

  it("builds storefront hrefs preserving filters and resetting cursor", () => {
    expect(
      buildStoreHref(
        "/store",
        { petType: "dog", condition: "joint-support", cursor: "cursor-1" },
        { petType: null },
      ),
    ).toBe("/store?condition=joint-support");
    expect(
      buildStoreHref(
        "/store/category/dogs",
        { petType: "dog" },
        { cursor: "cursor-2" },
      ),
    ).toBe("/store/category/dogs?petType=dog&cursor=cursor-2");
  });

  it("renders facet labels and product facet links", () => {
    expect(facetDisplayLabel(FACETS, "health_condition", "joint-support")).toBe(
      "Joint Support",
    );
    const links = buildProductFacetLinks(FACETS, {
      petTypes: ["dog"],
      lifeStages: ["senior"],
      conditions: ["joint_support"],
    });
    expect(links).toEqual([
      { label: "Dog", href: "/store?petType=dog" },
      { label: "Senior", href: "/store?lifeStage=senior" },
      { label: "Joint Support", href: "/store?condition=joint-support" },
    ]);
  });
});

describe("catalog media resolution", () => {
  const media = [
    {
      id: "mda_a",
      url: "/api/v1/media/mda_a",
      widthPx: 800,
      heightPx: 600,
      altText: "Front of pack",
      decorative: false,
      status: "ready",
      sortOrder: 2,
      primary: false,
    },
    {
      id: "mda_b",
      url: "/api/v1/media/mda_b",
      widthPx: 800,
      heightPx: 600,
      altText: null,
      decorative: true,
      status: "ready",
      sortOrder: 1,
      primary: true,
    },
  ] as unknown as ProductMedia[];

  it("extracts media ids and resolves ordered media with failure placeholders", async () => {
    expect(mediaIdFromUrl("http://localhost:3000/api/v1/media/mda%20one")).toBe(
      "mda one",
    );
    expect(mediaIdFromUrl("not-a-media-url")).toBeNull();
    const calls: string[] = [];
    const resolved = await resolveProductMedia(media, async (id) => {
      calls.push(id);
      if (id === "mda_a") return null;
      return `https://storage.example.test/${id}`;
    });
    expect(calls.sort()).toEqual(["mda_a", "mda_b"]);
    expect(resolved[0]).toMatchObject({
      id: "mda_b",
      url: "https://storage.example.test/mda_b",
      altText: "",
      decorative: true,
      primary: true,
    });
    expect(resolved[1]).toMatchObject({
      id: "mda_a",
      url: null,
      altText: "Front of pack",
    });
  });
});

describe("catalog public loaders", () => {
  it("requests facets and products without auth and preserves pagination", async () => {
    server.use(
      http.get(`${API_BASE}/catalog-facets`, () =>
        HttpResponse.json({ data: FACETS, meta: { requestId: "up" } }),
      ),
      http.get(`${API_BASE}/products`, ({ request }) => {
        expect(request.headers.get("authorization")).toBeNull();
        expect(new URL(request.url).searchParams.get("petType")).toBe("dog");
        expect(new URL(request.url).searchParams.get("limit")).toBe("5");
        return HttpResponse.json({
          data: [],
          meta: {
            requestId: "up",
            pagination: { limit: 5, cursor: "prd_cursor", hasMore: true },
          },
        });
      }),
    );
    const facets = await listFacets();
    expect(facets).toEqual(FACETS);
    const list = await listProducts({ petType: "dog" }, { limit: 5 });
    expect(list.pagination).toEqual({
      limit: 5,
      cursor: "prd_cursor",
      hasMore: true,
    });
  });

  it("maps API 404 to isNotFoundError on product detail", async () => {
    server.use(
      http.get(`${API_BASE}/products/missing-product`, () =>
        HttpResponse.json(
          {
            error: {
              code: "RESOURCE_NOT_FOUND",
              message: "Product not found.",
              requestId: "up",
            },
          },
          { status: 404 },
        ),
      ),
    );
    await expect(getProductBySlug("missing-product")).rejects.toSatisfy(
      isNotFoundError,
    );
  });
});
