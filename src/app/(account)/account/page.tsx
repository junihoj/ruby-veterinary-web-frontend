import type { Metadata } from "next";
import Link from "next/link";
import {
  CalendarClock,
  MailCheck,
  Phone,
  ReceiptText,
  RefreshCcw,
  PawPrint,
} from "lucide-react";

import { isSessionInvalidError } from "@/shared/api/errors";
import {
  Button,
  Card,
  CardContent,
  ClinicHoursChip,
  StatePanel,
} from "@/shared/components";
import { getClinicShellData } from "@/features/clinic-content/server";
import {
  expireSessionAndRedirect,
  getPageRequestContext,
  requireClientPage,
} from "@/features/auth/server";
import {
  PetsList,
  SummaryCard,
} from "@/features/account";
import type {
  OwnerPetSummary,
  Subscription,
} from "@/features/account";
import {
  getMyPets,
  getMySubscriptions,
} from "@/features/account/server";
import { OrderStatusBadge, RxStatusBadge } from "@/features/orders";
import type { OrderSummary } from "@/features/orders";
import { getMyOrders } from "@/features/orders/server";
import { formatClinicDate } from "@/shared/lib/format-date";
import { formatMoney } from "@/shared/lib/format-money";

export const metadata: Metadata = {
  title: "Your account",
};

async function settle<T>(
  promise: Promise<T>,
): Promise<{ ok: true; data: T } | { ok: false; error: unknown }> {
  try {
    return { ok: true, data: await promise };
  } catch (error) {
    return { ok: false, error };
  }
}

export default async function AccountPage() {
  const { sessionId, session } = await requireClientPage("/account");
  const requestContext = await getPageRequestContext();
  const clinic = await getClinicShellData();
  const context = {
    accessToken: session.accessToken,
    ...requestContext,
  };

  const [petsResult, subscriptionsResult, ordersResult] = await Promise.all([
    settle(getMyPets(context)),
    settle(getMySubscriptions(context)),
    settle(getMyOrders(context, { limit: 20 })),
  ]);

  for (const result of [petsResult, subscriptionsResult, ordersResult]) {
    if (!result.ok && isSessionInvalidError(result.error)) {
      await expireSessionAndRedirect(sessionId, "/account");
    }
  }

  const pets: OwnerPetSummary[] = petsResult.ok ? petsResult.data : [];
  const subscriptions: Subscription[] = subscriptionsResult.ok
    ? subscriptionsResult.data
    : [];
  const orders: OrderSummary[] = ordersResult.ok ? ordersResult.data : [];
  const displayName = session.displayName?.trim() || session.email;

  const activeSubscriptions = subscriptions.filter(
    (subscription) => subscription.status === "active",
  );
  const nextSubscription = [...activeSubscriptions].sort(
    (left, right) =>
      Date.parse(left.nextOrderAt) - Date.parse(right.nextOrderAt),
  )[0];
  const pausedCount = subscriptions.filter(
    (subscription) => subscription.status === "paused",
  ).length;
  const latestOrder = orders[0];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-semibold tracking-tight text-text-primary">
            Hello, {displayName}
          </h1>
          <p className="text-text-secondary">
            Here&apos;s what&apos;s happening with your pets and orders.
          </p>
          <div className="pt-1">
            <ClinicHoursChip status={clinic.hoursStatus} />
          </div>
        </div>
        <Button asChild variant="primary" size="lg">
          <Link href="/contact#appointment-request">
            <CalendarClock aria-hidden="true" />
            Book appointment
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Pets"
          value={petsResult.ok ? String(pets.length) : "Unavailable"}
          detail={
            !petsResult.ok
              ? "Pet records are temporarily unavailable."
              : pets.length > 0
                ? pets.map((pet) => pet.name).join(", ")
                : "No pets on your account yet."
          }
          href="/account/pets"
          linkLabel="Manage pets"
          icon={PawPrint}
        />
        <SummaryCard
          title="Subscriptions"
          value={
            subscriptionsResult.ok
              ? `${activeSubscriptions.length} active`
              : "Unavailable"
          }
          detail={
            !subscriptionsResult.ok
              ? "Subscriptions are temporarily unavailable."
              : nextSubscription
                ? `Next order ${formatClinicDate(nextSubscription.nextOrderAt)}${pausedCount > 0 ? ` · ${pausedCount} paused` : ""}`
                : pausedCount > 0
                  ? `${pausedCount} paused subscription${pausedCount === 1 ? "" : "s"}.`
                  : "No active subscriptions."
          }
          href="/account/subscriptions"
          linkLabel="Manage subscriptions"
          icon={RefreshCcw}
        />
        <SummaryCard
          title="Orders"
          value={
            ordersResult.ok
              ? latestOrder
                ? formatMoney(latestOrder.grandTotal, latestOrder.currency)
                : "None yet"
              : "Unavailable"
          }
          detail={
            !ordersResult.ok
              ? "Orders are temporarily unavailable."
              : latestOrder
                ? `Latest order placed ${formatClinicDate(latestOrder.placedAt)}.`
                : "Orders will appear here when you shop with us."
          }
          href="/orders"
          linkLabel="View orders"
          icon={ReceiptText}
        />
        <SummaryCard
          title="Account security"
          value={session.emailVerified ? "Verified" : "Email unverified"}
          detail={
            session.emailVerified
              ? "Your email address is verified."
              : "Verify your email address to secure your account."
          }
          href="/account/security"
          linkLabel="Security settings"
          icon={MailCheck}
          tone={session.emailVerified ? "success" : "warning"}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardContent className="space-y-4 p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl font-semibold text-text-primary">
                Recent orders
              </h2>
              <Link
                href="/orders"
                className="inline-flex min-h-11 items-center text-sm font-semibold text-brand underline-offset-4 hover:underline"
              >
                View all orders
              </Link>
            </div>
            {!ordersResult.ok ? (
              <p className="text-sm text-text-secondary">
                Your recent orders could not be loaded. Please call{" "}
                <a
                  href={clinic.phoneHref}
                  className="font-semibold text-brand underline-offset-4 hover:underline"
                >
                  {clinic.phone}
                </a>{" "}
                if you need details now.
              </p>
            ) : orders.length === 0 ? (
              <p className="text-sm text-text-secondary">
                You haven&apos;t placed an order yet. When you do, its status and
                prescription details will appear here.
              </p>
            ) : (
              <ul className="divide-y divide-border-primary">
                {orders.slice(0, 3).map((order) => (
                  <li
                    key={order.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                  >
                    <div className="space-y-0.5">
                      <p className="font-mono text-xs font-semibold text-text-primary">
                        {order.id}
                      </p>
                      <p className="text-xs text-text-secondary">
                        {formatClinicDate(order.placedAt)} ·{" "}
                        {formatMoney(order.grandTotal, order.currency)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <OrderStatusBadge status={order.status} />
                      <RxStatusBadge
                        hasRxLines={order.hasRxLines}
                        prescriptionStatus={order.prescriptionStatus}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4 p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl font-semibold text-text-primary">
                Your pets
              </h2>
              <Link
                href="/account/pets"
                className="inline-flex min-h-11 items-center text-sm font-semibold text-brand underline-offset-4 hover:underline"
              >
                View all pets
              </Link>
            </div>
            {!petsResult.ok ? (
              <p className="text-sm text-text-secondary">
                Pet records are temporarily unavailable. Call{" "}
                <a
                  href={clinic.phoneHref}
                  className="font-semibold text-brand underline-offset-4 hover:underline"
                >
                  {clinic.phone}
                </a>{" "}
                for help.
              </p>
            ) : pets.length === 0 ? (
              <StatePanel
                title="No pets on your account yet"
                description="Pets appear here after the clinic accepts your intake or first appointment."
                phone={clinic.phone}
                phoneHref={clinic.phoneHref}
              />
            ) : (
              <PetsList
                pets={pets.slice(0, 2)}
                phone={clinic.phone}
                phoneHref={clinic.phoneHref}
              />
            )}
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border-l-4 border-l-brand bg-ruby-50 p-5 dark:bg-bg-secondary">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-text-primary">
            Emergency outside hours?
          </h2>
          <p className="text-sm text-text-secondary">
            Call the clinic immediately and follow the emergency instruction, or
            go to the nearest emergency veterinary hospital.
          </p>
        </div>
        <Button asChild variant="brand-emergency">
          <a href={clinic.phoneHref}>
            <Phone aria-hidden="true" />
            Call {clinic.phone}
          </a>
        </Button>
      </div>
    </div>
  );
}
