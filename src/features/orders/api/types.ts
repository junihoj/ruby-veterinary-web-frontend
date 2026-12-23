import type { components } from "@/types/api/openapi";

export type OrderSummary = components["schemas"]["OrderResponse"];
export type OrderItem = components["schemas"]["OrderItemResponse"];
export type OrderDownloadGrant =
  components["schemas"]["OrderDownloadGrantResponse"];
export type OrderDownloadFileGrant =
  components["schemas"]["DownloadFileGrantResponse"];
export type DownloadUrl = components["schemas"]["DownloadUrlResponse"];
export type Fulfilment = components["schemas"]["FulfilmentResponse"];
export type OrderPayment = components["schemas"]["PaymentResponse"];

export interface OrderPagination {
  limit: number;
  cursor: string | null;
  hasMore: boolean;
}

export interface OrderListResult {
  orders: OrderSummary[];
  pagination: OrderPagination;
}

export interface OrderListOptions {
  limit?: number;
  cursor?: string;
}
