"use client";

import { RefreshCw } from "lucide-react";

import { Button } from "@/shared/components";

export interface LoadMoreOrdersProps {
  hasMore: boolean;
  cursor: string | null;
  loading: boolean;
  onLoadMore: () => void;
}

/** Load-more control for the order history list. */
export function LoadMoreOrders({
  hasMore,
  cursor,
  loading,
  onLoadMore,
}: LoadMoreOrdersProps) {
  if (!hasMore || !cursor) return null;
  return (
    <div className="flex justify-center pt-2">
      <Button
        type="button"
        variant="outline"
        onClick={onLoadMore}
        disabled={loading}
        aria-busy={loading}
      >
        {loading ? (
          <RefreshCw aria-hidden="true" className="animate-spin" />
        ) : null}
        {loading ? "Loading more orders..." : "Load more orders"}
      </Button>
    </div>
  );
}
