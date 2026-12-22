import Link from "next/link";

import { cn } from "@/shared/utils/cn";

import type { BlogCategory } from "../api/types";

export interface CategoryChipsProps {
  categories: readonly BlogCategory[];
  activeSlug?: string;
  className?: string;
}

export function CategoryChips({
  categories,
  activeSlug,
  className,
}: CategoryChipsProps) {
  return (
    <nav aria-label="Blog categories" className={cn("min-w-0", className)}>
      <ul className="flex flex-wrap gap-2">
        <li>
          <Link
            href="/blog"
            aria-current={activeSlug ? undefined : "page"}
            className={cn(
              "inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium transition-colors",
              !activeSlug
                ? "border-sage-700 bg-sage-700 text-white"
                : "border-border-primary bg-bg-elevated text-text-secondary hover:text-text-primary",
            )}
          >
            All
          </Link>
        </li>
        {categories.map((category) => {
          const active = activeSlug === category.slug;
          return (
            <li key={category.id}>
              <Link
                href={`/blog/category/${category.slug}`}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium transition-colors",
                  active
                    ? "border-sage-700 bg-sage-700 text-white"
                    : "border-border-primary bg-bg-elevated text-text-secondary hover:text-text-primary",
                )}
              >
                {category.name}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
