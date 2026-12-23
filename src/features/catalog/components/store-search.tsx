"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";

import { Button, Input } from "@/shared/components";

/**
 * URL-driven catalog search. Submitting navigates so the server component
 * refetches with the `q` filter and resets pagination.
 */
export function StoreSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentQuery = searchParams.get("q") ?? "";

  function applyQuery(nextQuery: string | null) {
    const params = new URLSearchParams(searchParams.toString());
    const trimmed = nextQuery?.trim();
    if (trimmed) {
      params.set("q", trimmed);
    } else {
      params.delete("q");
    }
    params.delete("cursor");
    const queryString = params.toString();
    router.push(queryString ? `${pathname}?${queryString}` : pathname);
  }

  return (
    <div className="space-y-2">
      <form
        role="search"
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          applyQuery(String(data.get("q") ?? ""));
        }}
      >
        <div className="min-w-0 flex-1 space-y-1">
          <label
            htmlFor="store-search"
            className="text-sm font-medium text-text-primary"
          >
            Search the store
          </label>
          <Input
            key={currentQuery}
            id="store-search"
            type="search"
            name="q"
            defaultValue={currentQuery}
            maxLength={100}
            placeholder="Search products, e.g. flea or joint"
          />
        </div>
        <Button type="submit" variant="primary">
          <Search aria-hidden="true" />
          Search
        </Button>
      </form>
      {currentQuery ? (
        <button
          type="button"
          onClick={() => applyQuery(null)}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-md text-sm font-medium text-brand underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <X aria-hidden="true" className="size-4" />
          Clear search for &quot;{currentQuery}&quot;
        </button>
      ) : null}
    </div>
  );
}
