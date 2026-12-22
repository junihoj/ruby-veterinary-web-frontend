import Link from "next/link";
import { Package } from "lucide-react";

import { Button, Card, CardContent, StatePanel } from "@/shared/components";
import { formatClinicDate } from "@/shared/lib/format-date";
import { formatMoney } from "@/shared/lib/format-money";

import type { OrderSummary } from "../api/types";
import { OrderStatusBadge, RxStatusBadge } from "./order-status-badge";

function fulfilmentLabel(method: string): string {
  if (method === "pickup" || method === "in_clinic_pickup") {
    return "In-clinic pickup";
  }
  if (method === "shipping" || method === "ship" || method === "delivery") {
    return "Delivery";
  }
  return method
    .split(/[_-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export interface OrderHistoryListProps {
  orders: readonly OrderSummary[];
  phone: string;
  phoneHref: string;
}

export function OrderHistoryList({
  orders,
  phone,
  phoneHref,
}: OrderHistoryListProps) {
  if (orders.length === 0) {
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
    <ul className="space-y-4">
      {orders.map((order) => (
        <li key={order.id}>
          <Card>
            <CardContent className="space-y-4 p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="font-mono text-sm font-semibold text-text-primary">
                    {order.id}
                  </p>
                  <p className="text-sm text-text-secondary">
                    Placed {formatClinicDate(order.placedAt)}
                    {order.items.length > 0
                      ? ` · ${order.items.reduce((sum, item) => sum + item.quantity, 0)} ${order.items.length === 1 && order.items[0].quantity === 1 ? "item" : "items"}`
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

              <p className="text-xs text-text-secondary">
                Fulfilment: {fulfilmentLabel(order.fulfilmentMethod)}
              </p>
            </CardContent>
          </Card>
        </li>
      ))}
    </ul>
  );
}
