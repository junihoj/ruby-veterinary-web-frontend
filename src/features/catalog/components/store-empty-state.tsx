import Link from "next/link";

import { Button, StatePanel } from "@/shared/components";

export interface StoreEmptyStateProps {
  title: string;
  description: string;
  phone: string;
  phoneHref: string;
  clearHref?: string;
}

export function StoreEmptyState({
  title,
  description,
  phone,
  phoneHref,
  clearHref,
}: StoreEmptyStateProps) {
  return (
    <StatePanel
      title={title}
      description={description}
      phone={phone}
      phoneHref={phoneHref}
      action={
        clearHref ? (
          <Button asChild variant="outline">
            <Link href={clearHref}>Clear filters</Link>
          </Button>
        ) : undefined
      }
    />
  );
}
