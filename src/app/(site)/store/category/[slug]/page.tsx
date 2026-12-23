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

export const revalidate = 60;

const PAGE_LIMIT = 12;

function findCategory(
  categories: readonly ProductCategoryNode[],
  slug: string,
): ProductCategoryNode | null {
  for (const category of categories) {
    if (category.slug === slug) return category;
    const nested = findCategory(category.children, slug);
    if (nested) return nested;
  }
  return null;
}

export async function generateMetadata({
  params,
}: PageProps<"/store/category/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  try {
    const categories = await listCategories();
    const category = findCategory(categories, slug);
    return {
      title: category ? `${category.name} - Store` : "Store category",
      description: category
        ? `Shop ${category.name} from the Ruby Veterinary Clinic store.`
        : "Browse products from the Ruby Veterinary Clinic store.",
    };
  } catch {
    return { title: "Store category" };
  }
}

export default async function StoreCategoryPage({
  params,
  searchParams,
}: PageProps<"/store/category/[slug]">) {
  const { slug } = await params;
  const clinic = await getClinicShellData();
  const query = await searchParams;
  const parsed = parseStoreSearchParams(query);
  // The category is fixed by the path; a query `category` param is ignored.
  const { category: _ignored, ...filters } = parsed;
  void _ignored;

  let categories: ProductCategoryNode[] = [];
  let facets: CatalogFacet[] = [];
  let cards: CatalogProductCardData[] = [];
  let pagination: StorePagination = {
    limit: PAGE_LIMIT,
    cursor: null,
    hasMore: false,
  };
  let categoryMissing = false;
  let degraded = false;

  try {
    [categories, facets] = await Promise.all([listCategories(), listFacets()]);
    const category = findCategory(categories, slug);
    if (!category) {
      categoryMissing = true;
    } else {
      const apiFilters = {
        ...mapStoreFiltersToApi(filters, facets),
        category: slug,
      };
      const list = await listProducts(apiFilters, { limit: PAGE_LIMIT });
      cards = await resolveProductListImages(list.products);
      pagination = list.pagination;
    }
  } catch {
    degraded = true;
  }

  if (degraded) {
    return (
      <div className="container-clinic py-12 sm:py-16">
        <StatePanel
          title="This category is temporarily unavailable"
          description="Please try again shortly, or call the clinic and our team can help you find the right product."
          phone={clinic.phone}
          phoneHref={clinic.phoneHref}
          action={
            <Button asChild variant="primary">
              <Link href={`/store/category/${encodeURIComponent(slug)}`}>
                <RefreshCw aria-hidden="true" />
                Try again
              </Link>
            </Button>
          }
        />
      </div>
    );
  }

  if (categoryMissing) {
    return (
      <div className="container-clinic py-12 sm:py-16">
        <StatePanel
          title="We couldn't find that category"
          description="This category may have moved or no longer has products. Browse the full store to find what you need."
          phone={clinic.phone}
          phoneHref={clinic.phoneHref}
          action={
            <Button asChild variant="primary">
              <Link href="/store">Browse the store</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const category = findCategory(categories, slug);
  const pathname = `/store/category/${encodeURIComponent(slug)}`;
  const filtersWithoutCategory: StoreFilterSlugs = { ...filters };

  return (
    <StorefrontView
      categories={categories}
      facets={facets}
      filters={filtersWithoutCategory}
      pathname={pathname}
      categorySlug={slug}
      categoryName={category?.name}
      cards={cards}
      pagination={pagination}
      phone={clinic.phone}
      phoneHref={clinic.phoneHref}
    />
  );
}
