import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RefreshCw } from "lucide-react";

import { isNotFoundError, isSessionInvalidError } from "@/shared/api/errors";
import { Button, StatePanel } from "@/shared/components";
import { getClinicShellData } from "@/features/clinic-content/server";
import {
  expireSessionAndRedirect,
  getPageRequestContext,
  requireClientPage,
} from "@/features/auth/server";
import { getMyPets } from "@/features/account/server";
import type { OwnerPetSummary } from "@/features/account";
import { OrderDetailView } from "@/features/orders";
import type { OrderSummary } from "@/features/orders";
import { getOrderDetail } from "@/features/orders/server";

export const metadata: Metadata = {
  title: "Order details",
};

export default async function OrderDetailPage({
  params,
}: PageProps<"/orders/[id]">) {
  const { id } = await params;
  const returnTo = `/orders/${encodeURIComponent(id)}`;
  const { sessionId, session } = await requireClientPage(returnTo);
  const requestContext = await getPageRequestContext();
  const clinic = await getClinicShellData();

  const context = {
    accessToken: session.accessToken,
    ...requestContext,
  };

  let order: OrderSummary;
  try {
    order = await getOrderDetail(context, id);
  } catch (error) {
    if (isNotFoundError(error)) notFound();
    if (isSessionInvalidError(error)) {
      await expireSessionAndRedirect(sessionId, returnTo);
    }
    return (
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="text-3xl font-semibold tracking-tight text-text-primary">
            Order details
          </h1>
          <p className="text-text-secondary">
            Your clinic store order.
          </p>
        </div>
        <StatePanel
          title="This order is temporarily unavailable"
          description="Please try again shortly, or call the clinic if you need an order update now."
          phone={clinic.phone}
          phoneHref={clinic.phoneHref}
          action={
            <Button asChild variant="primary">
              <Link href={returnTo}>
                <RefreshCw aria-hidden="true" />
                Try again
              </Link>
            </Button>
          }
        />
      </div>
    );
  }

  let pets: OwnerPetSummary[] = [];
  try {
    pets = await getMyPets(context);
  } catch {
    // Pet labels and the optional auto-refill pet selector degrade safely.
    pets = [];
  }

  return (
    <OrderDetailView
      order={order}
      pets={pets}
      phone={clinic.phone}
      phoneHref={clinic.phoneHref}
    />
  );
}
