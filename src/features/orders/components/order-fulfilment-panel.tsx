import { ExternalLink, MapPin, Package, Truck } from "lucide-react";

import { formatClinicDateTime } from "@/shared/lib/format-date";
import { safeHttpUrl } from "@/shared/lib/format";

import type { OrderSummary } from "../api/types";

function textValue(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

export function fulfilmentMethodLabel(method: string): string {
  if (method === "pickup" || method === "in_clinic_pickup") {
    return "Clinic pickup";
  }
  if (method === "shipping" || method === "ship" || method === "delivery") {
    return "Delivery";
  }
  if (method === "digital") return "Digital download";
  return method
    .split(/[_-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function fulfilmentStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    pending: "Pending",
    packed: "Packed",
    shipped: "Shipped",
    delivered: "Delivered",
    ready_for_pickup: "Ready for pickup",
    picked_up: "Collected",
    cancelled: "Cancelled",
  };
  return (
    labels[status] ??
    status
      .split(/[_-]+/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ")
  );
}

function shippingAddressLines(order: OrderSummary): string[] {
  const address = order.shippingAddress;
  if (!address || typeof address !== "object") return [];
  return [
    textValue(address.line1),
    textValue(address.line2),
    textValue(address.city),
    textValue((address as Record<string, unknown>).region),
    textValue(address.postalCode),
    textValue(address.country),
  ].filter((part): part is string => Boolean(part));
}

function TimestampRow({
  label,
  value,
}: {
  label: string;
  value: string | null | undefined;
}) {
  if (!value) return null;
  return (
    <div className="flex flex-wrap justify-between gap-2">
      <dt className="text-text-secondary">{label}</dt>
      <dd className="text-text-primary">{formatClinicDateTime(value)}</dd>
    </div>
  );
}

export interface OrderFulfilmentPanelProps {
  order: OrderSummary;
}

export function OrderFulfilmentPanel({ order }: OrderFulfilmentPanelProps) {
  const fulfilment = order.fulfilment ?? null;
  const method = fulfilment?.method ?? order.fulfilmentMethod;
  const methodLabel = fulfilmentMethodLabel(method);
  const trackingUrl = safeHttpUrl(fulfilment?.trackingUrl);
  const addressLines = shippingAddressLines(order);
  const isPickup = method === "pickup" || method === "in_clinic_pickup";

  return (
    <section
      aria-labelledby="order-fulfilment-heading"
      className="space-y-4 rounded-lg border border-border-primary bg-bg-elevated p-5"
    >
      <div className="flex items-center gap-2">
        {isPickup ? (
          <MapPin aria-hidden="true" className="size-5 text-sage-600" />
        ) : (
          <Truck aria-hidden="true" className="size-5 text-sage-600" />
        )}
        <h2
          id="order-fulfilment-heading"
          className="text-lg font-semibold text-text-primary"
        >
          Fulfilment
        </h2>
      </div>

      <dl className="space-y-1.5 text-sm">
        <div className="flex flex-wrap justify-between gap-2">
          <dt className="text-text-secondary">Method</dt>
          <dd className="font-medium text-text-primary">{methodLabel}</dd>
        </div>
        {fulfilment ? (
          <div className="flex flex-wrap justify-between gap-2">
            <dt className="text-text-secondary">Status</dt>
            <dd className="font-medium text-text-primary">
              {fulfilmentStatusLabel(fulfilment.status)}
            </dd>
          </div>
        ) : null}
      </dl>

      {addressLines.length > 0 ? (
        <div className="space-y-1 text-sm">
          <p className="font-medium text-text-primary">Delivery address</p>
          <address className="not-italic leading-relaxed text-text-secondary">
            {addressLines.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </address>
        </div>
      ) : null}

      {isPickup && fulfilment?.pickupCode ? (
        <p className="text-sm text-text-primary">
          Pickup code:{" "}
          <span className="font-mono font-semibold">
            {fulfilment.pickupCode}
          </span>
        </p>
      ) : null}

      {isPickup && (fulfilment?.collectedBy || fulfilment?.pickupVerified) ? (
        <p className="text-sm text-text-secondary">
          {fulfilment?.pickupVerified ? "Pickup verified" : "Collected"}
          {fulfilment?.collectedBy
            ? ` - collected by ${fulfilment.collectedBy}`
            : ""}
        </p>
      ) : null}

      {fulfilment?.carrier || fulfilment?.trackingNumber ? (
        <div className="space-y-1 text-sm">
          {fulfilment.carrier ? (
            <p className="text-text-secondary">
              Carrier:{" "}
              <span className="font-medium text-text-primary">
                {fulfilment.carrier}
              </span>
            </p>
          ) : null}
          {fulfilment.trackingNumber ? (
            <p className="text-text-secondary">
              Tracking number:{" "}
              <span className="font-mono text-text-primary">
                {fulfilment.trackingNumber}
              </span>
            </p>
          ) : null}
          {trackingUrl ? (
            <a
              href={trackingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-9 items-center gap-1.5 font-semibold text-brand underline-offset-4 hover:underline"
            >
              Track parcel
              <ExternalLink aria-hidden="true" className="size-4" />
            </a>
          ) : null}
        </div>
      ) : null}

      {fulfilment ? (
        <dl className="space-y-1.5 text-sm">
          <TimestampRow
            label="Estimated ready"
            value={fulfilment.estimatedReadyAt}
          />
          <TimestampRow label="Packed" value={fulfilment.packedAt} />
          <TimestampRow label="Shipped" value={fulfilment.shippedAt} />
          <TimestampRow label="Ready" value={fulfilment.readyAt} />
          <TimestampRow label="Collected" value={fulfilment.pickedUpAt} />
          <TimestampRow label="Completed" value={fulfilment.completedAt} />
        </dl>
      ) : order.status === "pending_payment" ||
        order.status === "awaiting_payment" ||
        order.status === "awaiting_prescription" ? (
        <p className="flex items-start gap-2 text-sm text-text-secondary">
          <Package aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          Fulfilment details will appear here once your order is being
          prepared.
        </p>
      ) : method === "digital" ? (
        <p className="text-sm text-text-secondary">
          Digital items become available in your order downloads once payment
          is confirmed.
        </p>
      ) : (
        <p className="text-sm text-text-secondary">
          Fulfilment updates will appear here as your order is prepared.
        </p>
      )}
    </section>
  );
}
