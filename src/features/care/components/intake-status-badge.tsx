import { CheckCircle2, Clock, Search, XCircle } from "lucide-react";

import { cn } from "@/shared/utils/cn";

export interface IntakeStatusBadgeProps {
  status: string;
  className?: string;
}

export interface IntakeStatusPresentation {
  label: string;
  description: string;
  className: string;
  icon: "received" | "in_review" | "accepted" | "rejected" | "unknown";
}

export function describeIntakeStatus(status: string): IntakeStatusPresentation {
  switch (status) {
    case "received":
      return {
        label: "Received",
        description:
          "We've got your intake. The clinic will start reviewing your details during opening hours.",
        className: "border-info-border bg-info-bg text-info",
        icon: "received",
      };
    case "in_review":
      return {
        label: "In review",
        description:
          "The clinic is reviewing your details and any files you sent. We'll contact you if we need anything else.",
        className: "border-warning-border bg-warning-bg text-warning",
        icon: "in_review",
      };
    case "accepted":
      return {
        label: "Accepted",
        description:
          "The clinic has accepted your intake and created your client record. Your pets will appear in your account.",
        className: "border-success-border bg-success-bg text-success",
        icon: "accepted",
      };
    case "rejected":
      return {
        label: "Not accepted",
        description:
          "The clinic couldn't accept this intake online. Call the clinic and we'll help you sort it out.",
        className: "border-error-border bg-error-bg text-error",
        icon: "rejected",
      };
    default:
      return {
        label: "Unknown status",
        description:
          "We can't display this status right now. Call the clinic and we'll help.",
        className: "border-border-primary bg-bg-secondary text-text-secondary",
        icon: "unknown",
      };
  }
}

const ICONS = {
  received: Clock,
  in_review: Search,
  accepted: CheckCircle2,
  rejected: XCircle,
  unknown: Clock,
} as const;

export function IntakeStatusBadge({
  status,
  className,
}: IntakeStatusBadgeProps) {
  const presentation = describeIntakeStatus(status);
  const Icon = ICONS[presentation.icon];
  return (
    <span
      className={cn(
        "inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold",
        presentation.className,
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-3.5" />
      {presentation.label}
    </span>
  );
}
