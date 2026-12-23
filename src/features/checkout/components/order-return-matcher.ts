import type { OrderSummary } from "@/features/orders";

export type ReturnOrderKind = "success" | "failed" | "rx" | "pending";

/** Match a hosted-payment return reference to the order's payment reference. */
export function findOrderByPaymentReference(
  orders: readonly OrderSummary[],
  reference: string | null | undefined,
): OrderSummary | null {
  const target = reference?.trim();
  if (!target) return null;
  return (
    orders.find(
      (order) => order.payment?.gatewayPaymentRef === target,
    ) ?? null
  );
}

/**
 * Classify a matched order for the return page. Never invents success from a
 * missing payment row: pending payment remains pending until the API says the
 * payment was captured or the order is paid.
 */
export function classifyReturnOrder(order: OrderSummary): ReturnOrderKind {
  if (order.status === "awaiting_prescription") return "rx";
  if (
    order.status === "cancelled" ||
    order.status === "refunded" ||
    order.payment?.status === "failed"
  ) {
    return "failed";
  }
  if (
    order.status === "paid" ||
    order.status === "fulfilling" ||
    order.status === "fulfilled" ||
    order.payment?.status === "captured"
  ) {
    return "success";
  }
  return "pending";
}
