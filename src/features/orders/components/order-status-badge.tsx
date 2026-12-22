import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Package,
  RefreshCcw,
  XCircle,
} from "lucide-react";

import { cn } from "@/shared/utils/cn";

const ORDER_LABELS: Record<string, string> = {
  pending_payment: "Awaiting payment",
  awaiting_payment: "Awaiting payment",
  awaiting_prescription: "Awaiting vet approval",
  paid: "Paid",
  fulfilling: "Preparing",
  fulfilled: "Fulfilled",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

function labelForStatus(status: string): string {
  return (
    ORDER_LABELS[status] ??
    status
      .split(/[_-]+/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ")
  );
}

function statusTone(status: string): string {
  if (status === "fulfilled" || status === "paid") {
    return "border-success-border bg-success-bg text-success";
  }
  if (
    status === "pending_payment" ||
    status === "awaiting_payment" ||
    status === "awaiting_prescription" ||
    status === "fulfilling"
  ) {
    return "border-warning-border bg-warning-bg text-warning";
  }
  if (status === "cancelled" || status === "refunded") {
    return "border-border-primary bg-bg-secondary text-text-secondary";
  }
  return "border-border-primary bg-bg-secondary text-text-secondary";
}

function StatusIcon({ status }: { status: string }) {
  if (status === "fulfilled" || status === "paid") {
    return <CheckCircle2 aria-hidden="true" className="size-3.5" />;
  }
  if (status === "refunded") {
    return <RefreshCcw aria-hidden="true" className="size-3.5" />;
  }
  if (status === "cancelled") {
    return <XCircle aria-hidden="true" className="size-3.5" />;
  }
  if (status === "fulfilling") {
    return <Package aria-hidden="true" className="size-3.5" />;
  }
  return <Clock aria-hidden="true" className="size-3.5" />;
}

export function OrderStatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
        statusTone(status),
        className,
      )}
    >
      <StatusIcon status={status} />
      {labelForStatus(status)}
    </span>
  );
}

const RX_LABELS: Record<string, string> = {
  pending: "Rx pending review",
  queried: "Rx query with vet",
  approved: "Rx approved",
  rejected: "Rx declined",
};

function rxLabel(status: string): string {
  return RX_LABELS[status] ?? labelForStatus(status);
}

function rxTone(status: string): string {
  if (status === "approved") {
    return "border-success-border bg-success-bg text-success";
  }
  if (status === "rejected") {
    return "border-error-border bg-error-bg text-error";
  }
  return "border-warning-border bg-warning-bg text-warning";
}

function RxIcon({ status }: { status: string }) {
  if (status === "approved") {
    return <CheckCircle2 aria-hidden="true" className="size-3.5" />;
  }
  if (status === "rejected") {
    return <AlertTriangle aria-hidden="true" className="size-3.5" />;
  }
  return <Clock aria-hidden="true" className="size-3.5" />;
}

export function RxStatusBadge({
  hasRxLines,
  prescriptionStatus,
}: {
  hasRxLines: boolean;
  prescriptionStatus: string | null;
}) {
  if (!hasRxLines) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-border-primary bg-bg-secondary px-2.5 py-1 text-xs font-medium text-text-secondary">
        No Rx items
      </span>
    );
  }
  const status = prescriptionStatus ?? "pending";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
        rxTone(status),
      )}
    >
      <RxIcon status={status} />
      {rxLabel(status)}
    </span>
  );
}
