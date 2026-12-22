import type { ClinicOpenStatus } from "@/shared/lib/clinic-hours";
import { cn } from "@/shared/utils/cn";

export interface ClinicHoursChipProps {
  status: ClinicOpenStatus;
  className?: string;
}

/**
 * Text-led open/closed indicator. Colour is paired with an explicit label, and
 * the hours detail remains visible without hover or JavaScript.
 */
export function ClinicHoursChip({ status, className }: ClinicHoursChipProps) {
  return (
    <span
      data-testid="clinic-hours-chip"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
        status.open
          ? "border-success-border bg-success-bg text-success"
          : "border-warning-border bg-warning-bg text-warning",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "size-1.5 rounded-full",
          status.open ? "bg-success" : "bg-warning",
        )}
      />
      <span>
        {status.label} · {status.detail}
      </span>
    </span>
  );
}
