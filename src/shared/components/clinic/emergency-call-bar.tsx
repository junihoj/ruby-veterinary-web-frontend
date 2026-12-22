import { Phone } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/utils/cn";

export interface EmergencyCallBarProps {
  phone: string;
  phoneHref: string;
  className?: string;
}

/**
 * Sticky emergency contact affordance on every owner-facing route:
 * fixed bottom on mobile, persistent strip at the top on desktop.
 * Rendered immediately after the skip link so it is the first tab stop.
 */
export function EmergencyCallBar({
  phone,
  phoneHref,
  className,
}: EmergencyCallBarProps) {
  return (
    <aside
      aria-label="Clinic emergency line"
      data-testid="emergency-call-bar"
      className={cn(
        "fixed inset-x-0 bottom-0 z-[var(--z-sticky)] border-t border-border-primary bg-bg-elevated/95 shadow-[0_-4px_18px_rgba(31,26,23,0.08)] backdrop-blur",
        "md:sticky md:inset-x-auto md:top-0 md:bottom-auto md:border-t-0 md:border-b md:shadow-none",
        className,
      )}
    >
      <div className="container-clinic flex min-h-16 items-center justify-between gap-3 py-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-ruby-50 text-brand dark:bg-ruby-900/40"
          >
            <Phone className="size-5" />
          </span>
          <div className="min-w-0 leading-tight">
            <p className="text-xs font-medium tracking-wide text-text-secondary">
              Pet emergency? Call the clinic
            </p>
            <a
              href={phoneHref}
              className="touch-target-md inline-flex items-center text-base font-semibold text-brand underline-offset-4 hover:underline"
            >
              {phone}
            </a>
          </div>
        </div>
        <Button
          asChild
          variant="brand-emergency"
          size="lg"
          className="shrink-0 px-4 sm:px-6"
        >
          <a href={phoneHref}>
            <Phone aria-hidden="true" />
            <span>Call now</span>
          </a>
        </Button>
      </div>
    </aside>
  );
}
