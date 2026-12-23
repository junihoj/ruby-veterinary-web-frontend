"use client";

import { apiFetch, apiFetchEnvelope } from "@/shared/api/client";

import type {
  DownloadUrl,
  OrderDownloadFileGrant,
  OrderListOptions,
  OrderListResult,
  OrderPagination,
  OrderSummary,
} from "./types";

function ordersPath(options: OrderListOptions): string {
  const params = new URLSearchParams();
  if (options.limit !== undefined) params.set("limit", String(options.limit));
  if (options.cursor) params.set("cursor", options.cursor);
  const query = params.toString();
  return query ? `/api/orders?${query}` : "/api/orders";
}

export async function listOrders(
  options: OrderListOptions = {},
): Promise<OrderListResult> {
  const limit = Math.min(100, Math.max(1, Math.trunc(options.limit ?? 20)));
  const envelope = await apiFetchEnvelope<
    OrderSummary[],
    { pagination?: OrderPagination }
  >(ordersPath({ ...options, limit }), { method: "GET", cache: "no-store" });
  const pagination =
    envelope.meta?.pagination ??
    ({ limit, cursor: null, hasMore: false } satisfies OrderPagination);
  return {
    orders: Array.isArray(envelope.data) ? envelope.data : [],
    pagination,
  };
}

export function loadMoreOrders(
  cursor: string,
  limit = 20,
): Promise<OrderListResult> {
  return listOrders({ cursor, limit });
}

export function fetchOrderDetail(orderId: string): Promise<OrderSummary> {
  return apiFetch<OrderSummary>(
    `/api/orders/${encodeURIComponent(orderId)}`,
    { method: "GET", cache: "no-store" },
  );
}

export function listOrderDownloads(
  orderId: string,
): Promise<OrderDownloadFileGrant[]> {
  return apiFetch<OrderDownloadFileGrant[]>(
    `/api/orders/${encodeURIComponent(orderId)}/downloads`,
    { method: "GET", cache: "no-store" },
  );
}

export function issueDownloadUrl(grantId: string): Promise<DownloadUrl> {
  return apiFetch<DownloadUrl>(
    `/api/downloads/${encodeURIComponent(grantId)}/url`,
    { method: "POST" },
  );
}
