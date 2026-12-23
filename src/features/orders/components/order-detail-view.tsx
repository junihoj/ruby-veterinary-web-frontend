"use client";

import Link from "next/link";
import { ArrowLeft, Phone } from "lucide-react";

import type { OwnerPetSummary } from "@/features/account";
import { Card, CardContent } from "@/shared/components";
import { formatClinicDateTime } from "@/shared/lib/format-date";
import { formatMoney } from "@/shared/lib/format-money";

import type { OrderSummary } from "../api/types";
import { OrderAutoRefillSection } from "./order-auto-refill-section";
import { OrderDownloadsList } from "./order-downloads-list";
import { OrderFulfilmentPanel } from "./order-fulfilment-panel";
import { OrderItemsList } from "./order-items-list";
import { OrderPaymentPanel } from "./order-payment-panel";
import { OrderStatusBadge, RxStatusBadge } from "./order-status-badge";

export interface OrderDetailViewProps {
  order: OrderSummary;
  pets?: readonly OwnerPetSummary[];
  phone: string;
  phoneHref: string;
}

export function OrderDetailView({
  order,
  pets = [],
  phone,
  phoneHref,
}: OrderDetailViewProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/orders"
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-brand underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to orders
        </Link>
        <Link
          href="/store"
          className="inline-flex min-h-11 items-center text-sm font-medium text-brand underline-offset-4 hover:underline"
        >
          Continue shopping
        </Link>
      </div>

      <Card>
        <CardContent className="space-y-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <p className="text-xs font-medium uppercase tracking-wide text-sage-600">
                Order
              </p>
              <h1 className="break-all font-mono text-xl font-semibold text-text-primary sm:text-2xl">
                {order.id}
              </h1>
              <p className="text-sm text-text-secondary">
                Placed {formatClinicDateTime(order.placedAt)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <OrderStatusBadge status={order.status} />
              <RxStatusBadge
                hasRxLines={order.hasRxLines}
                prescriptionStatus={order.prescriptionStatus}
              />
            </div>
          </div>

          <dl className="grid gap-1.5 border-t border-border-primary pt-4 text-sm sm:grid-cols-2">
            <div className="flex justify-between gap-4 sm:col-span-2">
              <dt className="text-text-secondary">Total</dt>
              <dd className="text-lg font-semibold text-text-primary">
                {formatMoney(order.grandTotal, order.currency)}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-text-secondary">Subtotal</dt>
              <dd className="text-text-primary">
                {formatMoney(order.subtotal, order.currency)}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-text-secondary">Tax</dt>
              <dd className="text-text-primary">
                {formatMoney(order.taxTotal, order.currency)}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-text-secondary">Shipping</dt>
              <dd className="text-text-primary">
                {formatMoney(order.shippingTotal, order.currency)}
              </dd>
            </div>
            {Number(order.refundedTotal) > 0 ? (
              <div className="flex justify-between gap-4">
                <dt className="text-text-secondary">Refunded</dt>
                <dd className="text-text-primary">
                  {formatMoney(order.refundedTotal, order.currency)}
                </dd>
              </div>
            ) : null}
          </dl>
        </CardContent>
      </Card>

      <OrderPaymentPanel order={order} phone={phone} phoneHref={phoneHref} />

      <div className="grid gap-6 lg:grid-cols-2">
        <OrderItemsList
          items={order.items}
          currency={order.currency}
          pets={pets}
        />
        <OrderFulfilmentPanel order={order} />
      </div>

      <OrderDownloadsList order={order} phone={phone} phoneHref={phoneHref} />

      <OrderAutoRefillSection
        order={order}
        pets={pets}
        phone={phone}
        phoneHref={phoneHref}
      />

      <div className="rounded-lg border border-border-primary bg-bg-secondary p-4 text-sm text-text-secondary">
        <p className="flex flex-wrap items-center gap-2">
          <Phone aria-hidden="true" className="size-4" />
          Need help with this order?{" "}
          <a
            href={phoneHref}
            className="font-semibold text-brand underline-offset-4 hover:underline"
          >
            Call {phone}
          </a>
        </p>
      </div>
    </div>
  );
}
