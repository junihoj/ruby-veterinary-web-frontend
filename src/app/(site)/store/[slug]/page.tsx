import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RefreshCw } from "lucide-react";

import { isNotFoundError } from "@/shared/api/errors";
import { Button, StatePanel } from "@/shared/components";
import { getClinicShellData } from "@/features/clinic-content/server";
import { ProductDetailView } from "@/features/catalog";
import type {
  CatalogFacet,
  CompositeOptionMeta,
  ProductDetail,
  ResolvedProductMedia,
} from "@/features/catalog";
import {
  getProductBySlug,
  listFacets,
  resolveCompositeOptionMeta,
  resolveProductMedia,
} from "@/features/catalog/server";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: PageProps<"/store/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  try {
    const product = await getProductBySlug(slug);
    return {
      title: product.name,
      description: product.summary,
    };
  } catch {
    return { title: "Product" };
  }
}

export default async function ProductPage({
  params,
}: PageProps<"/store/[slug]">) {
  const { slug } = await params;
  const clinic = await getClinicShellData();

  let product: ProductDetail;
  try {
    product = await getProductBySlug(slug);
  } catch (error) {
    if (isNotFoundError(error)) notFound();
    return (
      <div className="container-clinic py-12 sm:py-16">
        <StatePanel
          title="This product is temporarily unavailable"
          description="Please try again shortly, or call the clinic and our team can help you order this item."
          phone={clinic.phone}
          phoneHref={clinic.phoneHref}
          action={
            <Button asChild variant="primary">
              <Link href={`/store/${encodeURIComponent(slug)}`}>
                <RefreshCw aria-hidden="true" />
                Try again
              </Link>
            </Button>
          }
        />
      </div>
    );
  }

  const [media, facets, optionMeta]: [
    ResolvedProductMedia[],
    CatalogFacet[],
    Record<string, CompositeOptionMeta>,
  ] = await Promise.all([
    resolveProductMedia(product.media),
    listFacets().catch(() => []),
    resolveCompositeOptionMeta(product).catch(() => ({})),
  ]);

  return (
    <div className="container-clinic py-8 sm:py-12">
      <ProductDetailView
        product={product}
        media={media}
        facets={facets}
        optionMeta={optionMeta}
        phone={clinic.phone}
        phoneHref={clinic.phoneHref}
        returnTo={`/store/${product.slug}`}
      />
    </div>
  );
}
