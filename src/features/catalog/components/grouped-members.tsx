import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Card, CardContent } from "@/shared/components";

import type { ProductMember } from "../api/types";
import { ProductPrice } from "./product-price";

export interface GroupedMembersProps {
  members: readonly ProductMember[];
  currency: string | null;
}

/**
 * Grouped products are a curated list, not a cart line. Each member links to
 * its own product page where it can be bought individually.
 */
export function GroupedMembers({ members, currency }: GroupedMembersProps) {
  const ordered = [...members].sort(
    (left, right) => left.sortOrder - right.sortOrder,
  );
  if (ordered.length === 0) {
    return (
      <p className="text-sm text-text-secondary">
        This bundle has no items listed yet. Please call the clinic for help.
      </p>
    );
  }
  return (
    <section aria-labelledby="bundle-members-heading" className="space-y-3">
      <h2
        id="bundle-members-heading"
        className="text-lg font-semibold text-text-primary"
      >
        Items in this bundle
      </h2>
      <p className="text-sm text-text-secondary">
        Bundle items are added individually from their own product pages.
      </p>
      <ul className="space-y-3">
        {ordered.map((member) => (
          <li key={member.productId}>
            <Card>
              <CardContent className="p-4">
                <Link
                  href={`/store/${member.slug}`}
                  className="group flex items-center justify-between gap-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  <span className="min-w-0 space-y-1">
                    <span className="block font-semibold text-text-primary group-hover:underline">
                      {member.name}
                    </span>
                    <span className="block text-sm text-text-secondary">
                      {member.summary}
                    </span>
                    <ProductPrice
                      amount={member.fromPrice}
                      currency={currency}
                      prefix="From"
                      className="text-sm"
                    />
                  </span>
                  <ArrowRight
                    aria-hidden="true"
                    className="size-5 shrink-0 text-text-secondary"
                  />
                </Link>
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}
