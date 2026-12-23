import "server-only";

import {
  upstreamRequest,
  upstreamRequestWithMeta,
} from "@/shared/api/server/upstream";

import type {
  DownloadUrl,
  OrderDownloadFileGrant,
  OrderPagination,
  OrderSummary,
} from "../types";

export interface OrdersServerContext {
  accessToken: string;
  requestId: string;
  clientIp: string | null;
  userAgent: string | null;
}

function baseOptions(context: OrdersServerContext) {
  return {
    accessToken: context.accessToken,
    requestId: context.requestId,
    clientIp: context.clientIp,
    userAgent: context.userAgent,
  };
}

export interface FetchOrdersOptions {
  limit?: number;
  cursor?: string;
}

export interface OrdersPage {
  orders: OrderSummary[];
  pagination: OrderPagination;
}

/** Cursor-paginated order list preserving the API envelope pagination meta. */
export async function fetchMyOrdersPage(
  context: OrdersServerContext,
  options: FetchOrdersOptions = {},
): Promise<OrdersPage> {
  const limit = Math.min(100, Math.max(1, Math.trunc(options.limit ?? 20)));
  const params = new URLSearchParams({ limit: String(limit) });
  if (options.cursor) params.set("cursor", options.cursor);
  const result = await upstreamRequestWithMeta<
    OrderSummary[],
    { pagination?: OrderPagination }
  >({
    method: "GET",
    path: `/orders?${params.toString()}`,
    ...baseOptions(context),
  });
  const orders = Array.isArray(result.data) ? result.data : [];
  const pagination = result.meta?.pagination ?? {
    limit,
    cursor: null,
    hasMore: false,
  };
  return { orders, pagination };
}

/** Order list as a plain array (existing server-page loader contract). */
export async function fetchMyOrders(
  context: OrdersServerContext,
  options: { limit?: number; cursor?: string } = {},
): Promise<OrderSummary[]> {
  const result = await fetchMyOrdersPage(context, options);
  return result.orders;
}

export function fetchOrderDetail(
  context: OrdersServerContext,
  orderId: string,
): Promise<OrderSummary> {
  return upstreamRequest<OrderSummary>({
    method: "GET",
    path: `/orders/${encodeURIComponent(orderId)}`,
    ...baseOptions(context),
  });
}

export function fetchOrderDownloads(
  context: OrdersServerContext,
  orderId: string,
): Promise<OrderDownloadFileGrant[]> {
  return upstreamRequest<OrderDownloadFileGrant[]>({
    method: "GET",
    path: `/orders/${encodeURIComponent(orderId)}/downloads`,
    ...baseOptions(context),
  });
}

export function issueDownloadUrl(
  context: OrdersServerContext,
  grantId: string,
): Promise<DownloadUrl> {
  return upstreamRequest<DownloadUrl>({
    method: "POST",
    path: `/downloads/${encodeURIComponent(grantId)}/url`,
    ...baseOptions(context),
  });
}
