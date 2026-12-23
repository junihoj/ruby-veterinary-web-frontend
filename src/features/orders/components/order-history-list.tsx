"use client";

import Link from "next/link";
import { Package } from "lucide-react";
import { useState } from "react";

import { AppError } from "@/shared/api/errors";
import { Button, Card, CardContent, StatePanel } from "@/shared/components";
import { formatClinicDate } from "@/shared/lib/format-date";
import { formatMoney } from "@/shared/lib/format-money";

import { loadMoreOrders } from "../api/client";
import type { OrderPagination, OrderSummary } from "../api/types";
import { LoadMoreOrders } from "./load-more-orders";
import { OrderStatusBadge, RxStatusBadge } from "./order-status-badge";

function fulfilmentLabel(method: string): string {
  if (method === "pickup" || method === "in_clinic_pickup") {
    return "In-clinic pickup";
  }
  if (method === "shipping" || method === "ship" || method === "delivery") {
    return "Delivery";
  }
  if (method === "digital") return "Digital download";
  return method
    .split(/[_-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export interface OrderHistoryListProps {
  orders: readonly OrderSummary[];
  pagination?: OrderPagination;
  phone: string;
  phoneHref: string;
}

export function OrderHistoryList({
  orders,
  pagination,
  phone,
  phoneHref,
}: OrderHistoryListProps) {
  const [items, setItems] = useState<readonly OrderSummary[]>(orders);
  const [page, setPage] = useState<OrderPagination | undefined>(pagination);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  async function handleLoadMore() {
    const cursor = page?.cursor;
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    setLoadError(null);
    try {
      const result = await loadMoreOrders(cursor);
      setItems((previous) => {
        const seen = new Set(previous.map((order) => order.id));
        return [
          ...previous,
          ...result.orders.filter((order) => !seen.has(order.id)),
        ];
      });
      setPage(result.pagination);
    } catch (error) {
      setLoadError(
        error instanceof AppError
          ? `${error.message} Call ${phone} if you need help with an order.`
          : `We could not load more orders. Please try again or call ${phone}.`,
      );
    } finally {
      setLoadingMore(false);
    }
  }

  if (items.length === 0) {
    return (
      <StatePanel
        title="No orders yet"
        description="When you order supplies, diets or prescription items, they will appear here."
        phone={phone}
        phoneHref={phoneHref}
        action={
          <Button asChild variant="primary">
            <Link href="/contact">Contact the clinic</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <ul className="space-y-4">
        {items.map((order) => (
          <li key={order.id}>
            <Card>
              <CardContent className="space-y-4 p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <Link
                      href={`/orders/${order.id}`}
                      className="inline-flex min-h-9 items-center font-mono text-sm font-semibold text-brand underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      {order.id}
                    </Link>
                    <p className="text-sm text-text-secondary">
                      Placed {formatClinicDate(order.placedAt)}
                      {order.items.length > 0
                        ? ` - ${order.items.reduce((sum, item) => sum + item.quantity, 0)} ${order.items.length === 1 && order.items[0].quantity === 1 ? "item" : "items"}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex flex-col items-start gap-2 sm:items-end">
                    <p className="text-lg font-semibold text-text-primary">
                      {formatMoney(order.grandTotal, order.currency)}
                    </p>
                    <div className="flex flex-wrap gap-2 sm:justify-end">
                      <OrderStatusBadge status={order.status} />
                      <RxStatusBadge
                        hasRxLines={order.hasRxLines}
                        prescriptionStatus={order.prescriptionStatus}
                      />
                    </div>
                  </div>
                </div>

                {order.items.length > 0 ? (
                  <ul className="divide-y divide-border-primary rounded-lg border border-border-primary">
                    {order.items.map((item) => (
                      <li
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
                      >
                        <span className="flex items-center gap-2 text-text-primary">
                          <Package
                            aria-hidden="true"
                            className="size-4 shrink-0 text-sage-600"
                          />
                          <span>
                            {item.quantity} × {item.name}
                          </span>
                        </span>
                        <span className="text-text-secondary">
                          {formatMoney(item.lineTotal, order.currency)}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-text-secondary">
                    Fulfilment: {fulfilmentLabel(order.fulfilmentMethod)}
                  </p>
                  <Link
                    href={`/orders/${order.id}`}
                    className="inline-flex min-h-9 items-center text-sm font-medium text-brand underline-offset-4 hover:underline"
                  >
                    View order details
                  </Link>
                </div>
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>

      {loadError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-3 rounded-md border border-error-border bg-error-bg p-3 text-sm text-error"
        >
          <span>{loadError}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleLoadMore()}
            disabled={loadingMore}
          >
            Try again
          </Button>
        </div>
      ) : null}

      <LoadMoreOrders
        hasMore={page?.hasMore ?? false}
        cursor={page?.cursor ?? null}
        loading={loadingMore}
        onLoadMore={() => void handleLoadMore()}
      />
    </div>
  );
}
