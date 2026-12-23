import Link from "next/link";
import { X } from "lucide-react";

import { Button } from "@/shared/components";

import {
  buildCatalogFilterGroups,
  buildStoreHref,
  facetDisplayLabel,
} from "../api/schemas";
import type {
  CatalogFacet,
  CatalogProductCardData,
  ProductCategoryNode,
  StoreFilterSlugs,
  StorePagination,
} from "../api/types";
import { FilterRail } from "./filter-rail";
import { ProductGrid } from "./product-grid";
import { StoreEmptyState } from "./store-empty-state";
import { StoreSearch } from "./store-search";

export interface StorefrontViewProps {
  categories: readonly ProductCategoryNode[];
  facets: readonly CatalogFacet[];
  filters: StoreFilterSlugs;
  pathname: string;
  /** Category fixed by `/store/category/[slug]` (not a query filter). */
  categorySlug?: string;
  categoryName?: string;
  cards: readonly CatalogProductCardData[];
  pagination: StorePagination;
  phone: string;
  phoneHref: string;
}

function findCategoryLabel(
  categories: readonly ProductCategoryNode[],
  slug: string,
): string {
  for (const category of categories) {
    if (category.slug === slug) return category.name;
    const nested = findCategoryLabel(category.children, slug);
    if (nested) return nested;
  }
  return slug
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

/** Shared server-rendered storefront layout for `/store` and category pages. */
export function StorefrontView({
  categories,
  facets,
  filters,
  pathname,
  categorySlug,
  categoryName,
  cards,
  pagination,
  phone,
  phoneHref,
}: StorefrontViewProps) {
  const groups = buildCatalogFilterGroups(facets, filters, pathname);
  const activeChips: Array<{ key: string; label: string; href: string }> = [];

  if (!categorySlug && filters.category) {
    activeChips.push({
      key: "category",
      label: `Category: ${findCategoryLabel(categories, filters.category)}`,
      href: buildStoreHref(pathname, filters, { category: null }),
    });
  }
  for (const key of ["petType", "lifeStage", "condition"] as const) {
    const slug = filters[key];
    if (!slug) continue;
    const facetType =
      key === "petType"
        ? "pet_type"
        : key === "lifeStage"
          ? "life_stage"
          : "health_condition";
    activeChips.push({
      key,
      label: facetDisplayLabel(facets, facetType, slug),
      href: buildStoreHref(pathname, filters, { [key]: null }),
    });
  }
  if (filters.q) {
    activeChips.push({
      key: "q",
      label: `Search: "${filters.q}"`,
      href: buildStoreHref(pathname, filters, { q: null }),
    });
  }

  const hasActiveFilters = activeChips.length > 0;
  const clearHref = buildStoreHref(pathname, filters, {
    category: null,
    petType: null,
    lifeStage: null,
    condition: null,
    q: null,
  });
  const loadMoreHref =
    pagination.hasMore && pagination.cursor
      ? buildStoreHref(pathname, filters, { cursor: pagination.cursor })
      : null;
  const productCount = cards.length;

  return (
    <div className="container-clinic space-y-8 py-10 sm:py-12">
      <header className="space-y-3">
        <p className="text-sm font-medium uppercase tracking-wide text-sage-600">
          Clinic store
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-text-primary sm:text-4xl">
          {categoryName ?? (filters.q ? `Search results for "${filters.q}"` : "Shop the store")}
        </h1>
        <p className="max-w-2xl text-base leading-relaxed text-text-secondary">
          Parasite prevention, diets, supplements, care guides and prescription
          items selected by our clinic team. Prescription items are reviewed by
          our vet before payment.
        </p>
        <StoreSearch />
      </header>

      <div className="grid gap-8 lg:grid-cols-[250px_minmax(0,1fr)]">
        <div className="min-w-0">
          <FilterRail
            categories={categories}
            groups={groups}
            activeCategorySlug={categorySlug ?? filters.category}
            hasActiveFilters={hasActiveFilters}
            clearHref={clearHref}
          />
        </div>

        <div className="min-w-0 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-text-secondary" role="status">
              {productCount === 0
                ? "No products found"
                : `${productCount} ${productCount === 1 ? "product" : "products"} shown`}
            </p>
            {hasActiveFilters ? (
              <ul className="flex flex-wrap items-center gap-2" aria-label="Active filters">
                {activeChips.map((chip) => (
                  <li key={chip.key}>
                    <Link
                      href={chip.href}
                      className="inline-flex min-h-9 items-center gap-1 rounded-full border border-border-primary bg-bg-secondary px-3 text-xs font-medium text-text-primary hover:border-primary"
                    >
                      {chip.label}
                      <X aria-hidden="true" className="size-3.5" />
                      <span className="sr-only">Remove filter</span>
                    </Link>
                  </li>
                ))}
                <li>
                  <Link
                    href={clearHref}
                    className="inline-flex min-h-9 items-center text-xs font-semibold text-brand underline-offset-4 hover:underline"
                  >
                    Clear all
                  </Link>
                </li>
              </ul>
            ) : null}
          </div>

          {cards.length === 0 ? (
            <StoreEmptyState
              title="No products match these filters"
              description="Try removing a filter or searching for a different term. If you are looking for a specific diet or medicine, call the clinic and our team can help."
              phone={phone}
              phoneHref={phoneHref}
              clearHref={hasActiveFilters ? clearHref : undefined}
            />
          ) : (
            <ProductGrid products={cards} />
          )}

          {loadMoreHref ? (
            <div className="flex justify-center pt-2">
              <Button asChild variant="outline">
                <Link href={loadMoreHref}>Load more products</Link>
              </Button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
