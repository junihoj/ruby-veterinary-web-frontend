import "server-only";

import { publicUpstreamRequest } from "@/shared/api/server/public-upstream";

import type {
  CatalogFacet,
  CatalogProductCardData,
  CompositeOptionMeta,
  MediaUrl,
  ProductCategoryNode,
  ProductDetail,
  ProductMedia,
  ProductSummary,
  ResolvedProductMedia,
  StoreApiFilters,
  StorePagination,
  StoreProductList,
} from "../types";

function encodeSlug(slug: string): string {
  return encodeURIComponent(slug);
}

/** Strip the API `/api/v1/media/<id>` reference to its media id. */
export function mediaIdFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const match = /\/media\/([^/?#]+)\/?$/.exec(url.trim());
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

/** Public `GET /media/{id}` -> short-lived signed URL, or null on failure. */
export async function resolveMediaUrl(
  mediaId: string,
): Promise<string | null> {
  try {
    const result = await publicUpstreamRequest<MediaUrl>({
      path: `/media/${encodeURIComponent(mediaId)}`,
    });
    const url = result.data?.url;
    return typeof url === "string" && url.length > 0 ? url : null;
  } catch {
    return null;
  }
}

/**
 * Resolve every media item through the public media endpoint, deduplicated by
 * media id. Failures become `url: null` so pages keep rendering a placeholder.
 */
export async function resolveProductMedia(
  media: readonly ProductMedia[] | undefined,
  resolver: (mediaId: string) => Promise<string | null> = resolveMediaUrl,
): Promise<ResolvedProductMedia[]> {
  const list = [...(media ?? [])].sort(
    (left, right) => left.sortOrder - right.sortOrder,
  );
  const ids = new Map<string, string | null>();
  for (const item of list) {
    const id = mediaIdFromUrl(item.url) ?? item.id;
    if (!ids.has(id)) ids.set(id, null);
  }
  const entries = await Promise.all(
    [...ids.keys()].map(async (id) => [id, await resolver(id)] as const),
  );
  for (const [id, url] of entries) ids.set(id, url);
  return list.map((item) => {
    const id = mediaIdFromUrl(item.url) ?? item.id;
    return {
      id,
      url: ids.get(id) ?? null,
      altText: item.altText ?? "",
      decorative: item.decorative === true,
      primary: item.primary,
      sortOrder: item.sortOrder,
      widthPx: item.widthPx,
      heightPx: item.heightPx,
    };
  });
}

export async function listProducts(
  filters: StoreApiFilters,
  options: { limit?: number } = {},
): Promise<StoreProductList> {
  const limit = Math.min(100, Math.max(1, Math.trunc(options.limit ?? 20)));
  const result = await publicUpstreamRequest<
    ProductSummary[],
    { pagination?: StorePagination }
  >({
    path: "/products",
    query: {
      limit,
      ...(filters.cursor ? { cursor: filters.cursor } : {}),
      ...(filters.category ? { category: filters.category } : {}),
      ...(filters.petType ? { petType: filters.petType } : {}),
      ...(filters.lifeStage ? { lifeStage: filters.lifeStage } : {}),
      ...(filters.condition ? { condition: filters.condition } : {}),
      ...(filters.q ? { q: filters.q } : {}),
    },
  });
  const pagination = result.meta?.pagination;
  return {
    products: result.data,
    pagination: {
      limit: pagination?.limit ?? limit,
      cursor: pagination?.cursor ?? null,
      hasMore: pagination?.hasMore === true,
    },
  };
}

export async function getProductBySlug(slug: string): Promise<ProductDetail> {
  const result = await publicUpstreamRequest<ProductDetail>({
    path: `/products/${encodeSlug(slug)}`,
  });
  return result.data;
}

export async function listFacets(): Promise<CatalogFacet[]> {
  const result = await publicUpstreamRequest<CatalogFacet[]>({
    path: "/catalog-facets",
  });
  return result.data;
}

export async function listCategories(): Promise<ProductCategoryNode[]> {
  const result = await publicUpstreamRequest<ProductCategoryNode[]>({
    path: "/product-categories",
    query: { hideEmpty: true },
  });
  return result.data;
}

/**
 * Resolve card images for a product list with one public media call per unique
 * media id. A failed resolution becomes `imageUrl: null` (placeholder card).
 */
export async function resolveProductListImages(
  products: readonly ProductSummary[],
  resolver: (mediaId: string) => Promise<string | null> = resolveMediaUrl,
): Promise<CatalogProductCardData[]> {
  const mediaIdByProduct = new Map<string, string>();
  for (const product of products) {
    const media = product.primaryImage;
    if (!media) continue;
    const id = mediaIdFromUrl(media.url) ?? media.id;
    if (id) mediaIdByProduct.set(product.id, id);
  }
  const uniqueIds = [...new Set(mediaIdByProduct.values())];
  const resolved = new Map<string, string | null>();
  await Promise.all(
    uniqueIds.map(async (id) => {
      resolved.set(id, await resolver(id));
    }),
  );
  return products.map((product) => {
    const id = mediaIdByProduct.get(product.id);
    return {
      product,
      imageUrl: id ? (resolved.get(id) ?? null) : null,
    };
  });
}

/**
 * Resolve per-option facts the product detail does not carry: the variant id
 * for unpinned composite options and whether any option is a prescription
 * product (so the PDP asks for the pet before the API derives the Rx flag).
 */
export async function resolveCompositeOptionMeta(
  product: ProductDetail,
): Promise<Record<string, CompositeOptionMeta>> {
  if (product.slots.length === 0) return {};
  const optionSlugs = new Set<string>();
  for (const slot of product.slots) {
    for (const option of slot.options) optionSlugs.add(option.slug);
  }
  const details = new Map<string, ProductDetail | null>();
  await Promise.all(
    [...optionSlugs].map(async (slug) => {
      try {
        details.set(slug, await getProductBySlug(slug));
      } catch {
        details.set(slug, null);
      }
    }),
  );
  const meta: Record<string, CompositeOptionMeta> = {};
  for (const slot of product.slots) {
    for (const option of slot.options) {
      const detail = details.get(option.slug) ?? null;
      const activeVariants = (detail?.variants ?? []).filter(
        (variant) => variant.active,
      );
      const defaultVariant =
        activeVariants.find((variant) => variant.isDefault) ??
        activeVariants[0] ??
        null;
      meta[option.id] = {
        variantId: option.variantId ?? defaultVariant?.id ?? null,
        requiresPrescription: detail?.requiresPrescription === true,
      };
    }
  }
  return meta;
}
