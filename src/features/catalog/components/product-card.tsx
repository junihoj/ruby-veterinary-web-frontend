import Link from "next/link";
import { ImageIcon, Package } from "lucide-react";

import { Card, CardContent } from "@/shared/components";

import type { ProductSummary } from "../api/types";
import { ProductPrice } from "./product-price";
import { RxBadge } from "./rx-badge";

export interface ProductCardProps {
  product: ProductSummary;
  imageUrl?: string | null;
}

/**
 * Catalog card links to the product detail page only. Add-to-cart lives on the
 * PDP because the list endpoint does not include variant ids/stock.
 */
export function ProductCard({ product, imageUrl = null }: ProductCardProps) {
  const unavailable =
    !product.purchasable || product.productType === "grouped";
  const external = product.productType === "external";

  return (
    <Card className="h-full overflow-hidden transition-shadow hover:shadow-md">
      <CardContent className="flex h-full flex-col gap-4 p-0">
        <Link
          href={`/store/${product.slug}`}
          className="group flex h-full flex-col outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <div className="flex aspect-[4/3] items-center justify-center overflow-hidden border-b border-border-primary bg-bg-secondary">
            {imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imageUrl}
                alt={product.name}
                loading="lazy"
                className="size-full object-cover"
              />
            ) : (
              <span
                aria-hidden="true"
                className="flex flex-col items-center gap-1 text-text-secondary"
              >
                <ImageIcon className="size-8" />
                <span className="text-xs">No image</span>
              </span>
            )}
          </div>

          <div className="flex flex-1 flex-col gap-2 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-text-secondary">
              {product.category.name}
            </p>
            <h3 className="text-lg font-semibold leading-tight text-text-primary group-hover:underline">
              {product.name}
            </h3>
            <p className="line-clamp-2 text-sm text-text-secondary">
              {product.summary}
            </p>

            <div className="mt-auto space-y-2 pt-2">
              <div className="flex flex-wrap items-center gap-2">
                {product.requiresPrescription ? <RxBadge /> : null}
                {external ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-border-primary bg-bg-secondary px-2.5 py-0.5 text-xs font-medium text-text-secondary">
                    Partner site
                  </span>
                ) : null}
                {product.isDownloadable || product.isVirtual ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-border-primary bg-bg-secondary px-2.5 py-0.5 text-xs font-medium text-text-secondary">
                    <Package aria-hidden="true" className="size-3.5" />
                    Digital
                  </span>
                ) : null}
              </div>
              {unavailable && !external ? (
                <p className="text-sm font-medium text-text-secondary">
                  View details for availability
                </p>
              ) : (
                <ProductPrice
                  amount={product.fromPrice}
                  currency={product.currency}
                  prefix={
                    product.productType === "variable" ||
                    product.productType === "composite"
                      ? "From"
                      : undefined
                  }
                />
              )}
            </div>
          </div>
        </Link>
      </CardContent>
    </Card>
  );
}
