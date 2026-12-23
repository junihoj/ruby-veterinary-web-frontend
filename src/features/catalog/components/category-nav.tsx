import Link from "next/link";

import { cn } from "@/shared/utils/cn";

import type { ProductCategoryNode } from "../api/types";

export interface CategoryNavProps {
  categories: readonly ProductCategoryNode[];
  activeSlug?: string;
  className?: string;
}

/** Category links for the storefront; links to category pages. */
export function CategoryNav({
  categories,
  activeSlug,
  className,
}: CategoryNavProps) {
  if (categories.length === 0) return null;
  return (
    <nav aria-label="Product categories" className={cn("space-y-2", className)}>
      <h2 className="text-sm font-semibold uppercase tracking-wide text-text-secondary">
        Categories
      </h2>
      <ul className="flex flex-wrap gap-2 lg:flex-col lg:gap-1">
        <li>
          <Link
            href="/store"
            aria-current={!activeSlug ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium lg:w-full",
              !activeSlug
                ? "bg-sage-100 text-sage-700 dark:bg-sage-900/40 dark:text-sage-300"
                : "text-text-secondary hover:bg-bg-secondary hover:text-text-primary",
            )}
          >
            All products
          </Link>
        </li>
        {categories.map((category) => {
          const active = activeSlug === category.slug;
          return (
            <li key={category.id}>
              <Link
                href={`/store/category/${category.slug}`}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center justify-between gap-2 rounded-md px-3 text-sm font-medium lg:w-full",
                  active
                    ? "bg-sage-100 text-sage-700 dark:bg-sage-900/40 dark:text-sage-300"
                    : "text-text-secondary hover:bg-bg-secondary hover:text-text-primary",
                )}
              >
                <span>{category.name}</span>
                <span className="text-xs text-text-secondary">
                  {category.productCount}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
