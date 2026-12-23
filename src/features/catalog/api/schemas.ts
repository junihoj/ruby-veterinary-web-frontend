import type {
  CatalogFacet,
  CatalogFacetLink,
  CatalogFilterGroup,
  CatalogFilterOption,
  StoreApiFilters,
  StoreFilterSlugs,
} from "./types";

export type SearchParamValue = string | string[] | undefined;

const FILTER_KEYS = [
  "category",
  "petType",
  "lifeStage",
  "condition",
  "q",
  "cursor",
] as const;

const SLUG_PATTERN = /^[a-z0-9][a-z0-9_-]{0,63}$/i;
const CURSOR_PATTERN = /^[a-z0-9_-]{1,200}$/i;

export const FACET_TYPE_BY_FILTER = {
  petType: "pet_type",
  lifeStage: "life_stage",
  condition: "health_condition",
} as const;

function firstValue(value: SearchParamValue): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

function cleanSlug(value: SearchParamValue): string | undefined {
  const raw = firstValue(value)?.trim();
  if (!raw) return undefined;
  return SLUG_PATTERN.test(raw) ? raw.toLowerCase() : undefined;
}

/**
 * Parse Next.js `searchParams` into validated URL filter values. Unknown or
 * malformed params are ignored rather than forwarded to the public API.
 */
export function parseStoreSearchParams(
  params: Record<string, SearchParamValue>,
): StoreFilterSlugs {
  const filters: StoreFilterSlugs = {};
  const category = cleanSlug(params.category);
  if (category) filters.category = category;
  const petType = cleanSlug(params.petType);
  if (petType) filters.petType = petType;
  const lifeStage = cleanSlug(params.lifeStage);
  if (lifeStage) filters.lifeStage = lifeStage;
  const condition = cleanSlug(params.condition);
  if (condition) filters.condition = condition;

  const q = firstValue(params.q)?.trim().replace(/\s+/g, " ");
  if (q) filters.q = q.slice(0, 100);

  const rawCursor = firstValue(params.cursor)?.trim();
  if (rawCursor && CURSOR_PATTERN.test(rawCursor)) {
    filters.cursor = rawCursor;
  }
  return filters;
}

/**
 * Translate URL facet slugs into the API's facet values using the active facet
 * definitions from `GET /catalog-facets`. Unknown slugs are dropped so the
 * storefront never silently maps to a different value.
 */
export function mapStoreFiltersToApi(
  filters: StoreFilterSlugs,
  facets: readonly CatalogFacet[],
): StoreApiFilters {
  const api: StoreApiFilters = {};
  if (filters.category) api.category = filters.category;
  if (filters.q) api.q = filters.q;
  if (filters.cursor) api.cursor = filters.cursor;

  for (const key of ["petType", "lifeStage", "condition"] as const) {
    const slug = filters[key];
    if (!slug) continue;
    const facetType = FACET_TYPE_BY_FILTER[key];
    const facet = facets.find(
      (candidate) =>
        candidate.facetType === facetType &&
        candidate.slug.toLowerCase() === slug.toLowerCase(),
    );
    if (facet) api[key] = facet.value;
  }
  return api;
}

/** Build a storefront URL preserving unrelated filters and resetting cursor. */
export function buildStoreHref(
  pathname: string,
  current: StoreFilterSlugs,
  patch: Partial<Record<keyof StoreFilterSlugs, string | null | undefined>> = {},
): string {
  const next: StoreFilterSlugs = {};
  for (const key of FILTER_KEYS) {
    if (key === "cursor" && !("cursor" in patch)) continue;
    const value =
      key in patch
        ? patch[key]
        : (current as Record<string, string | undefined>)[key];
    if (value) (next as Record<string, string>)[key] = value;
  }
  const params = new URLSearchParams();
  for (const key of FILTER_KEYS) {
    const value = next[key];
    if (value) params.set(key, value);
  }
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

/** Human label for a facet slug, falling back to title case. */
export function facetDisplayLabel(
  facets: readonly CatalogFacet[],
  facetType: string,
  slug: string,
): string {
  const facet = facets.find(
    (candidate) =>
      candidate.facetType === facetType &&
      candidate.slug.toLowerCase() === slug.toLowerCase(),
  );
  if (facet?.value) {
    return facet.value
      .split(/[_-]+/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ");
  }
  return slug
    .split(/[_-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

/** Build filter groups (facet links) for the storefront filter rail. */
export function buildCatalogFilterGroups(
  facets: readonly CatalogFacet[],
  filters: StoreFilterSlugs,
  pathname: string,
): CatalogFilterGroup[] {
  const definitions = [
    { key: "petType", facetType: "pet_type" as const, label: "Pet type" },
    { key: "lifeStage", facetType: "life_stage" as const, label: "Life stage" },
    {
      key: "condition",
      facetType: "health_condition" as const,
      label: "Health condition",
    },
  ] as const;

  return definitions
    .map(({ key, facetType, label }) => {
      const options: CatalogFilterOption[] = facets
        .filter((facet) => facet.facetType === facetType && facet.active)
        .slice()
        .sort(
          (left, right) =>
            left.sortOrder - right.sortOrder ||
            left.value.localeCompare(right.value),
        )
        .map((facet) => {
          const active =
            filters[key]?.toLowerCase() === facet.slug.toLowerCase();
          return {
            slug: facet.slug,
            label: facetDisplayLabel(facets, facetType, facet.slug),
            active,
            href: buildStoreHref(pathname, filters, {
              [key]: active ? null : facet.slug,
            }),
          };
        });
      return { key, label, options };
    })
    .filter((group) => group.options.length > 0);
}

/** Map a product's facet values to public storefront filter links. */
export function buildProductFacetLinks(
  facets: readonly CatalogFacet[],
  productFacets: {
    petTypes: readonly string[];
    lifeStages: readonly string[];
    conditions: readonly string[];
  },
): CatalogFacetLink[] {
  const definitions = [
    {
      key: "petType" as const,
      facetType: "pet_type" as const,
      values: productFacets.petTypes,
    },
    {
      key: "lifeStage" as const,
      facetType: "life_stage" as const,
      values: productFacets.lifeStages,
    },
    {
      key: "condition" as const,
      facetType: "health_condition" as const,
      values: productFacets.conditions,
    },
  ];
  const links: CatalogFacetLink[] = [];
  for (const definition of definitions) {
    for (const value of definition.values) {
      const facet = facets.find(
        (candidate) =>
          candidate.facetType === definition.facetType &&
          candidate.value.toLowerCase() === value.toLowerCase(),
      );
      if (facet) {
        links.push({
          label: facetDisplayLabel(facets, definition.facetType, facet.slug),
          href: buildStoreHref("/store", { [definition.key]: facet.slug }),
        });
      } else {
        links.push({
          label: value
            .split(/[_-]+/)
            .filter(Boolean)
            .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
            .join(" "),
          href: buildStoreHref("/store", { [definition.key]: value }),
        });
      }
    }
  }
  return links;
}
