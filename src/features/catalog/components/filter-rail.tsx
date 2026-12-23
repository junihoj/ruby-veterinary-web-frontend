"use client";

import Link from "next/link";
import { SlidersHorizontal, X } from "lucide-react";
import { useState } from "react";

import {
  Button,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/shared/components";
import { cn } from "@/shared/utils/cn";

import type { CatalogFilterGroup, ProductCategoryNode } from "../api/types";
import { CategoryNav } from "./category-nav";

export interface FilterRailProps {
  categories: readonly ProductCategoryNode[];
  groups: readonly CatalogFilterGroup[];
  activeCategorySlug?: string;
  hasActiveFilters?: boolean;
  clearHref?: string;
}

function FilterSections({
  categories,
  groups,
  activeCategorySlug,
  hasActiveFilters,
  clearHref,
  onNavigate,
}: FilterRailProps & { onNavigate?: () => void }) {
  return (
    <div className="space-y-6">
      <CategoryNav
        categories={categories}
        activeSlug={activeCategorySlug}
      />

      {groups.map((group) => (
        <section key={group.key} aria-labelledby={`filter-heading-${group.key}`}>
          <h2
            id={`filter-heading-${group.key}`}
            className="text-sm font-semibold uppercase tracking-wide text-text-secondary"
          >
            {group.label}
          </h2>
          <ul className="mt-2 flex flex-wrap gap-2 lg:flex-col lg:gap-1">
            {group.options.map((option) => (
              <li key={option.slug}>
                <Link
                  href={option.href}
                  onClick={onNavigate}
                  aria-current={option.active ? "true" : undefined}
                  className={cn(
                    "inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium lg:w-full",
                    option.active
                      ? "bg-sage-100 text-sage-700 dark:bg-sage-900/40 dark:text-sage-300"
                      : "text-text-secondary hover:bg-bg-secondary hover:text-text-primary",
                  )}
                >
                  {option.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {hasActiveFilters && clearHref ? (
        <Link
          href={clearHref}
          onClick={onNavigate}
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-brand underline-offset-4 hover:underline"
        >
          <X aria-hidden="true" className="size-4" />
          Clear all filters
        </Link>
      ) : null}
    </div>
  );
}

/** Storefront filter rail: desktop sidebar and mobile sheet drawer. */
export function FilterRail(props: FilterRailProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="lg:hidden">
        <Button
          type="button"
          variant="outline"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
        >
          <SlidersHorizontal aria-hidden="true" />
          Filters
        </Button>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent
            side="left"
            className="w-full max-w-sm overflow-y-auto sm:max-w-sm"
          >
            <SheetHeader>
              <SheetTitle>Filter products</SheetTitle>
              <SheetDescription>
                Narrow the store by category, pet type, life stage or health
                condition.
              </SheetDescription>
            </SheetHeader>
            <div
              className="px-4 pb-6"
              onClick={(event) => {
                if ((event.target as HTMLElement).closest("a")) {
                  setOpen(false);
                }
              }}
            >
              <FilterSections {...props} />
            </div>
          </SheetContent>
        </Sheet>
      </div>

      <aside className="hidden lg:block">
        <div className="rounded-lg border border-border-primary bg-bg-elevated p-5">
          <FilterSections {...props} />
        </div>
      </aside>
    </>
  );
}
