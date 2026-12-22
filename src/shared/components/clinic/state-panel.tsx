import type { ReactNode } from "react";

import { cn } from "@/shared/utils/cn";

export interface StatePanelProps {
  title: string;
  description: string;
  action?: ReactNode;
  phone?: string;
  phoneHref?: string;
  className?: string;
}

/**
 * Shared empty/error/denied state. Every state keeps a phone fallback visible
 * so the user is never left without a path to the clinic.
 */
export function StatePanel({
  title,
  description,
  action,
  phone,
  phoneHref,
  className,
}: StatePanelProps) {
  return (
    <section
      className={cn(
        "mx-auto flex max-w-xl flex-col items-center gap-4 rounded-lg border border-border-primary bg-bg-elevated px-6 py-10 text-center shadow-sm",
        className,
      )}
    >
      <h2 className="text-2xl font-semibold text-text-primary">{title}</h2>
      <p className="text-base text-text-secondary">{description}</p>
      {action ? <div className="pt-1">{action}</div> : null}
      {phone && phoneHref ? (
        <p className="text-sm text-text-secondary">
          Need help now?{" "}
          <a
            href={phoneHref}
            className="font-semibold text-brand underline-offset-4 hover:underline"
          >
            Call {phone}
          </a>
        </p>
      ) : null}
    </section>
  );
}
