"use client";

import Link from "next/link";
import { RefreshCw, ShoppingBag } from "lucide-react";
import { useState } from "react";

import { AppError } from "@/shared/api/errors";
import {
  Button,
  ConfirmDialog,
  Skeleton,
  StatePanel,
} from "@/shared/components";

import { useCart, useClearCart } from "../hooks/use-cart";
import { useCartPets } from "../hooks/use-cart-pets";
import { CartLineList } from "./cart-line";
import { CartSummary } from "./cart-summary";
import { EmptyCart } from "./empty-cart";

export interface CartPageViewProps {
  phone: string;
  phoneHref: string;
}

export function CartPageView({ phone, phoneHref }: CartPageViewProps) {
  const cartQuery = useCart();
  const clearCart = useClearCart();
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const cart = cartQuery.data;
  const needsPets = Boolean(
    cart?.items.some((item) => item.requiresPrescription && item.petId),
  );
  const petsQuery = useCartPets(needsPets);

  if (cartQuery.isPending) {
    return (
      <div className="space-y-4" aria-busy="true">
        <p role="status" className="sr-only">
          Loading your cart
        </p>
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (cartQuery.isError || !cart) {
    const error = cartQuery.error;
    const unauthenticated =
      error instanceof AppError &&
      (error.code === "UNAUTHENTICATED" || error.status === 401);
    if (unauthenticated) {
      return (
        <StatePanel
          title="Sign in to view your cart"
          description="Your cart is saved to your account. Sign in to see the items you have added."
          phone={phone}
          phoneHref={phoneHref}
          action={
            <Button asChild variant="primary">
              <Link href="/login?returnTo=%2Fcart">Sign in</Link>
            </Button>
          }
        />
      );
    }
    return (
      <StatePanel
        title="Your cart is temporarily unavailable"
        description="We could not load your cart just now. Please try again shortly, or call the clinic if you need help completing an order."
        phone={phone}
        phoneHref={phoneHref}
        action={
          <Button
            type="button"
            variant="primary"
            onClick={() => void cartQuery.refetch()}
            disabled={cartQuery.isFetching}
          >
            <RefreshCw aria-hidden="true" />
            Try again
          </Button>
        }
      />
    );
  }

  if (cart.items.length === 0) {
    return <EmptyCart phone={phone} phoneHref={phoneHref} />;
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
      <section aria-label="Cart items" className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="inline-flex items-center gap-2 text-sm text-text-secondary">
            <ShoppingBag aria-hidden="true" className="size-4" />
            {cart.itemCount} {cart.itemCount === 1 ? "item" : "items"} in your
            cart
          </p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setConfirmClearOpen(true)}
            disabled={clearCart.isPending}
          >
            Clear cart
          </Button>
        </div>

        {clearCart.isError ? (
          <div
            role="alert"
            className="rounded-md border border-error-border bg-error-bg p-3 text-sm text-error"
          >
            {clearCart.error instanceof AppError
              ? clearCart.error.message
              : `We could not clear your cart. Please try again or call ${phone}.`}
          </div>
        ) : null}

        <CartLineList items={cart.items} pets={petsQuery.data} />

        <ConfirmDialog
          open={confirmClearOpen}
          onOpenChange={setConfirmClearOpen}
          title="Clear your cart?"
          description="Every item will be removed from your cart. You can add items again from the store."
          confirmLabel="Clear cart"
          pendingLabel="Clearing..."
          destructive
          isPending={clearCart.isPending}
          onConfirm={() => {
            clearCart.mutate(undefined, {
              onSuccess: () => {
                setConfirmClearOpen(false);
              },
            });
          }}
        />
      </section>

      <aside className="min-w-0">
        <div className="space-y-4 rounded-lg border border-border-primary bg-bg-elevated p-5 lg:sticky lg:top-24">
          <h2 className="text-lg font-semibold text-text-primary">
            Order summary
          </h2>
          <CartSummary
            itemCount={cart.itemCount}
            subtotal={cart.subtotal}
            currency={cart.currency}
          />
          <Link
            href="/store"
            className="inline-flex min-h-11 items-center text-sm font-medium text-brand underline-offset-4 hover:underline"
          >
            Continue shopping
          </Link>
        </div>
      </aside>
    </div>
  );
}
