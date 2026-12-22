import "server-only";

import { upstreamRequest } from "@/shared/api/server/upstream";

import type { OrderSummary } from "../types";

export interface OrdersServerContext {
  accessToken: string;
  requestId: string;
  clientIp: string | null;
  userAgent: string | null;
}

export async function fetchMyOrders(
  context: OrdersServerContext,
  options: { limit?: number } = {},
): Promise<OrderSummary[]> {
  const limit = Math.min(100, Math.max(1, Math.trunc(options.limit ?? 20)));
  return upstreamRequest<OrderSummary[]>({
    method: "GET",
    path: `/orders?limit=${limit}`,
    accessToken: context.accessToken,
    requestId: context.requestId,
    clientIp: context.clientIp,
    userAgent: context.userAgent,
  });
}
