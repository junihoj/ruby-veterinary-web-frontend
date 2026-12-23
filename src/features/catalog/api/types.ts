import type { components } from "@/types/api/openapi";

export type ProductSummary = components["schemas"]["ProductSummaryResponse"];
export type ProductDetail = components["schemas"]["ProductDetailResponse"];
export type ProductVariant = components["schemas"]["ProductVariantResponse"];
export type ProductOption = components["schemas"]["ProductOptionResponse"];
export type ProductOptionValue =
  components["schemas"]["ProductOptionValueResponse"];
export type ProductMember = components["schemas"]["ProductMemberResponse"];
export type ProductSlot = components["schemas"]["ProductSlotResponse"];
export type ProductSlotOption =
  components["schemas"]["ProductSlotOptionResponse"];
export type ProductMedia = components["schemas"]["ProductMediaResponse"];
export type ProductCategoryNode =
  components["schemas"]["ProductCategoryTreeNodeResponse"];
export type ProductCategoryRef = components["schemas"]["ProductCategoryRefResponse"];
export type CatalogFacet = components["schemas"]["CatalogFacetResponse"];
export type MediaUrl = components["schemas"]["MediaUrlResponse"];
export type ProductFacets = components["schemas"]["ProductFacetsResponse"];

/** URL-addressable filter values (facet slugs, category slug, search terms). */
export interface StoreFilterSlugs {
  category?: string;
  petType?: string;
  lifeStage?: string;
  condition?: string;
  q?: string;
  cursor?: string;
}

/** Filters translated to API query parameters (facet values, not slugs). */
export interface StoreApiFilters {
  category?: string;
  petType?: string;
  lifeStage?: string;
  condition?: string;
  q?: string;
  cursor?: string;
}

export interface StorePagination {
  limit: number;
  cursor: string | null;
  hasMore: boolean;
}

export interface StoreProductList {
  products: ProductSummary[];
  pagination: StorePagination;
}

export interface ResolvedProductMedia {
  id: string;
  url: string | null;
  altText: string;
  decorative: boolean;
  primary: boolean;
  sortOrder: number;
  widthPx: number | null;
  heightPx: number | null;
}

export interface CatalogProductCardData {
  product: ProductSummary;
  imageUrl: string | null;
}

export interface CatalogFilterOption {
  slug: string;
  label: string;
  active: boolean;
  href: string;
}

export interface CatalogFilterGroup {
  key: "petType" | "lifeStage" | "condition";
  label: string;
  options: CatalogFilterOption[];
}

export interface CatalogFacetLink {
  label: string;
  href: string;
}

export interface CatalogComponentSelection {
  slotId: string;
  productId: string;
  variantId: string;
  quantity: number;
}

/** Per composite slot option facts resolved server-side from component products. */
export interface CompositeOptionMeta {
  variantId: string | null;
  requiresPrescription: boolean;
}
