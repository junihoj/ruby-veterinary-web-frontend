import type { Metadata } from "next";
import Link from "next/link";
import { RefreshCw } from "lucide-react";

import { Button, StatePanel } from "@/shared/components";
import { getClinicShellData } from "@/features/clinic-content/server";
import {
  StorefrontView,
  mapStoreFiltersToApi,
  parseStoreSearchParams,
} from "@/features/catalog";
import type {
  CatalogFacet,
  CatalogProductCardData,
  ProductCategoryNode,
  StoreFilterSlugs,
  StorePagination,
} from "@/features/catalog";
import {
  listCategories,
  listFacets,
  listProducts,
  resolveProductListImages,
} from "@/features/catalog/server";

export const metadata: Metadata = {
  title: "Store",
  description:
    "Shop parasite prevention, prescription diets, supplements, care guides and prescription items from Ruby Veterinary Clinic.",
};

export const revalidate = 60;

const PAGE_LIMIT = 12;

export default async function StorePage({ searchParams }: PageProps<"/store">) {
  const clinic = await getClinicShellData();
  const params = await searchParams;
  const filters: StoreFilterSlugs = parseStoreSearchParams(params);

  let categories: ProductCategoryNode[];
  let facets: CatalogFacet[];
  let cards: CatalogProductCardData[];
  let pagination: StorePagination;

  try {
    [categories, facets] = await Promise.all([listCategories(), listFacets()]);
    const apiFilters = mapStoreFiltersToApi(filters, facets);
    const list = await listProducts(apiFilters, { limit: PAGE_LIMIT });
    cards = await resolveProductListImages(list.products);
    pagination = list.pagination;
  } catch {
    return (
      <div className="container-clinic py-12 sm:py-16">
        <StatePanel
          title="The store is temporarily unavailable"
          description="Please try again shortly, or call the clinic and our team can help you order supplies, diets or prescription items."
          phone={clinic.phone}
          phoneHref={clinic.phoneHref}
          action={
            <Button asChild variant="primary">
              <Link href="/store">
                <RefreshCw aria-hidden="true" />
                Try again
              </Link>
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <StorefrontView
      categories={categories}
      facets={facets}
      filters={filters}
      pathname="/store"
      cards={cards}
      pagination={pagination}
      phone={clinic.phone}
      phoneHref={clinic.phoneHref}
    />
  );
}
