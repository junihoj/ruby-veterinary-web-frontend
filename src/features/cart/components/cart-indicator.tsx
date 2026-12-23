"use client";

import { ShoppingCart } from "lucide-react";

import { useAuthSession } from "@/features/auth";
import { Button } from "@/shared/components";

import { useCart } from "../hooks/use-cart";
import { openCartDrawer } from "../hooks/use-cart-drawer";

/**
 * Header cart island. Shows the count only for signed-in clients and opens
 * the shared cart drawer without affecting the static emergency header.
 */
export function CartIndicator() {
  const session = useAuthSession();
  const authenticated =
    session.data?.authenticated === true &&
    session.data.user?.kind === "client";
  const cartQuery = useCart({ enabled: authenticated });
  const count = authenticated ? (cartQuery.data?.itemCount ?? 0) : 0;
  const label = count > 0 ? `Cart, ${count} ${count === 1 ? "item" : "items"}` : "Cart";

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="relative"
      aria-label={label}
      aria-haspopup="dialog"
      onClick={openCartDrawer}
    >
      <ShoppingCart aria-hidden="true" />
      {count > 0 ? (
        <span
          aria-hidden="true"
          className="absolute -right-0.5 -top-0.5 inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-semibold leading-5 text-primary-foreground"
        >
          {count > 99 ? "99+" : count}
        </span>
      ) : null}
    </Button>
  );
}
