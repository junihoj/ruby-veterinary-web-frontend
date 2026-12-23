"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { RefreshCw } from "lucide-react";

import { useAuthSession } from "@/features/auth";
import {
  Button,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  Skeleton,
} from "@/shared/components";
import { buildLoginHref } from "@/shared/lib/safe-redirect";

import { useCart } from "../hooks/use-cart";
import { useCartPets } from "../hooks/use-cart-pets";
import {
  closeCartDrawer,
  useCartDrawerEverOpened,
  useCartDrawerOpen,
} from "../hooks/use-cart-drawer";
import { CartLineList } from "./cart-line";
import { CartSummary } from "./cart-summary";

export interface CartDrawerProps {
  phone: string;
  phoneHref: string;
}

/**
 * Owner-shell drawer. It mounts its query/content lazily on first open so
 * public/static pages do not fetch cart data until the owner asks for it.
 */
export function CartDrawer({ phone, phoneHref }: CartDrawerProps) {
  const open = useCartDrawerOpen();
  const everOpened = useCartDrawerEverOpened();

  if (!everOpened) return null;
  return <CartDrawerContent open={open} phone={phone} phoneHref={phoneHref} />;
}

function CartDrawerContent({
  open,
  phone,
  phoneHref,
}: {
  open: boolean;
  phone: string;
  phoneHref: string;
}) {
  const pathname = usePathname();
  const session = useAuthSession();
  const authenticated =
    session.data?.authenticated === true &&
    session.data.user?.kind === "client";
  const cartQuery = useCart({ enabled: authenticated });
  const cart = cartQuery.data;
  const needsPets = Boolean(
    cart?.items.some((item) => item.requiresPrescription && item.petId),
  );
  const petsQuery = useCartPets(needsPets && authenticated);
  const loginHref = buildLoginHref(pathname || "/store", "/account");

  return (
    <Sheet
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) closeCartDrawer();
      }}
    >
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 p-0 sm:max-w-md"
      >
        <SheetHeader className="border-b border-border-primary p-4 pr-12">
          <SheetTitle className="text-lg text-text-primary">
            Your cart
          </SheetTitle>
          <SheetDescription className="text-text-secondary">
            Review the items in your cart before checkout.
          </SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {session.isPending ? (
            <div className="space-y-3" aria-busy="true">
              <p role="status" className="sr-only">
                Checking your cart
              </p>
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : !authenticated ? (
            <div className="space-y-3 py-6 text-center">
              <p className="font-semibold text-text-primary">
                Sign in to use your cart
              </p>
              <p className="text-sm text-text-secondary">
                Your cart is saved to your account so it stays with you between
                visits.
              </p>
              <Button asChild variant="primary">
                <Link href={loginHref} onClick={closeCartDrawer}>
                  Sign in
                </Link>
              </Button>
              <p className="text-sm text-text-secondary">
                New to the clinic store?{" "}
                <Link
                  href="/store"
                  onClick={closeCartDrawer}
                  className="font-medium text-brand underline-offset-4 hover:underline"
                >
                  Browse the store
                </Link>
              </p>
            </div>
          ) : cartQuery.isPending ? (
            <div className="space-y-3" aria-busy="true">
              <p role="status" className="sr-only">
                Loading your cart
              </p>
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </div>
          ) : cartQuery.isError || !cart ? (
            <div
              role="alert"
              className="space-y-3 rounded-md border border-error-border bg-error-bg p-4 text-sm text-error"
            >
              <p>
                We could not load your cart just now. Please try again or call{" "}
                {phone}.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void cartQuery.refetch()}
                  disabled={cartQuery.isFetching}
                >
                  <RefreshCw aria-hidden="true" />
                  Try again
                </Button>
                <a
                  href={phoneHref}
                  className="inline-flex min-h-9 items-center font-semibold underline underline-offset-4"
                >
                  Call {phone}
                </a>
              </div>
            </div>
          ) : cart.items.length === 0 ? (
            <div className="space-y-3 py-6 text-center">
              <p className="font-semibold text-text-primary">
                Your cart is empty
              </p>
              <p className="text-sm text-text-secondary">
                Browse the store to add parasite prevention, diets and
                prescription items.
              </p>
              <Button asChild variant="primary">
                <Link href="/store" onClick={closeCartDrawer}>
                  Browse the store
                </Link>
              </Button>
            </div>
          ) : (
            <CartLineList
              items={cart.items}
              pets={petsQuery.data}
              compact
              className="border-t border-border-primary"
            />
          )}
        </div>

        {authenticated && cart && cart.items.length > 0 ? (
          <SheetFooter className="border-t border-border-primary p-4">
            <CartSummary
              itemCount={cart.itemCount}
              subtotal={cart.subtotal}
              currency={cart.currency}
              compact
            />
            <div className="grid grid-cols-2 gap-2">
              <Button asChild variant="outline">
                <Link href="/cart" onClick={closeCartDrawer}>
                  View cart
                </Link>
              </Button>
              <Button asChild variant="primary">
                <Link href="/checkout" onClick={closeCartDrawer}>
                  Checkout
                </Link>
              </Button>
            </div>
          </SheetFooter>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
