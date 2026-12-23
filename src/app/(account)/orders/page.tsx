import type { Metadata } from "next";

import { isSessionInvalidError } from "@/shared/api/errors";
import { StatePanel } from "@/shared/components";
import { getClinicShellData } from "@/features/clinic-content/server";
import {
  expireSessionAndRedirect,
  getPageRequestContext,
  requireClientPage,
} from "@/features/auth/server";
import { OrderHistoryList } from "@/features/orders";
import type { OrderPagination, OrderSummary } from "@/features/orders";
import { getMyOrdersPage } from "@/features/orders/server";

export const metadata: Metadata = {
  title: "Orders",
};

export default async function OrdersPage() {
  const { sessionId, session } = await requireClientPage("/orders");
  const requestContext = await getPageRequestContext();
  const clinic = await getClinicShellData();

  let orders: OrderSummary[];
  let pagination: OrderPagination;
  try {
    const result = await getMyOrdersPage(
      {
        accessToken: session.accessToken,
        ...requestContext,
      },
      { limit: 20 },
    );
    orders = result.orders;
    pagination = result.pagination;
  } catch (error) {
    if (isSessionInvalidError(error)) {
      await expireSessionAndRedirect(sessionId, "/orders");
    }
    return (
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="text-3xl font-semibold tracking-tight text-text-primary">
            Orders
          </h1>
          <p className="text-text-secondary">
            Your recent clinic store orders.
          </p>
        </div>
        <StatePanel
          title="Your orders are temporarily unavailable"
          description="Please try again shortly, or call the clinic if you need an order update now."
          phone={clinic.phone}
          phoneHref={clinic.phoneHref}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-3xl font-semibold tracking-tight text-text-primary">
          Orders
        </h1>
        <p className="text-text-secondary">
          Your recent clinic store orders. Need help with an order? Call{" "}
          {clinic.phone}.
        </p>
      </div>
      <OrderHistoryList
        orders={orders}
        pagination={pagination}
        phone={clinic.phone}
        phoneHref={clinic.phoneHref}
      />
    </div>
  );
}
