import { ShieldAlert } from "lucide-react";

import { cn } from "@/shared/utils/cn";

/** Consistent prescription-required badge for cards and PDPs. */
export function RxBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-warning-border bg-warning-bg px-2.5 py-0.5 text-xs font-medium text-warning",
        className,
      )}
    >
      <ShieldAlert aria-hidden="true" className="size-3.5" />
      Prescription required
    </span>
  );
}
