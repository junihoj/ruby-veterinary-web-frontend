import type { CatalogProductCardData } from "../api/types";
import { ProductCard } from "./product-card";

export interface ProductGridProps {
  products: readonly CatalogProductCardData[];
}

export function ProductGrid({ products }: ProductGridProps) {
  return (
    <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {products.map(({ product, imageUrl }) => (
        <li key={product.id}>
          <ProductCard product={product} imageUrl={imageUrl} />
        </li>
      ))}
    </ul>
  );
}
