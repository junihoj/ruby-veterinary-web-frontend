import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowRight } from "lucide-react";

import { Card, CardContent } from "@/shared/components";
import { cn } from "@/shared/utils/cn";

export interface SummaryCardProps {
  title: string;
  value: string;
  detail: string;
  href: string;
  linkLabel: string;
  icon: LucideIcon;
  tone?: "default" | "warning" | "info" | "success";
}

const TONE_CLASS: Record<NonNullable<SummaryCardProps["tone"]>, string> = {
  default: "bg-sage-50 text-sage-700 dark:bg-sage-900/40 dark:text-sage-300",
  warning: "bg-warning-bg text-warning",
  info: "bg-info-bg text-info",
  success: "bg-success-bg text-success",
};

export function SummaryCard({
  title,
  value,
  detail,
  href,
  linkLabel,
  icon: Icon,
  tone = "default",
}: SummaryCardProps) {
  return (
    <Card className="h-full">
      <CardContent className="flex h-full flex-col gap-3 p-5">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-medium text-text-secondary">{title}</p>
          <span
            className={cn(
              "inline-flex size-9 shrink-0 items-center justify-center rounded-full",
              TONE_CLASS[tone],
            )}
          >
            <Icon aria-hidden="true" className="size-4" />
          </span>
        </div>
        <p className="text-2xl font-semibold tracking-tight text-text-primary">
          {value}
        </p>
        <p className="text-sm text-text-secondary">{detail}</p>
        <Link
          href={href}
          className="mt-auto inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-brand underline-offset-4 hover:underline"
        >
          {linkLabel} <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </CardContent>
    </Card>
  );
}
