"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Phone, RefreshCw, ShoppingCart } from "lucide-react";
import { useRef, useState } from "react";

import { useCart } from "@/features/cart";
import { AppError } from "@/shared/api/errors";
import { Button, Skeleton, StatePanel } from "@/shared/components";
import { queryKeys } from "@/shared/config/query-keys";
import { safeHttpUrl } from "@/shared/lib/format";
import { assignLocation } from "@/shared/lib/navigation";

import { placeOrder } from "../api/client";
import {
  EMPTY_SHIPPING_ADDRESS,
  parseDeliveryAddress,
  type CheckoutRequestInput,
  type FulfilmentMethod,
  type ShippingAddressValues,
} from "../api/schemas";
import { useQuote } from "../hooks/use-quote";
import { CheckoutBlockers } from "./checkout-blockers";
import { EmailVerificationNotice } from "./email-verification-notice";
import { FulfilmentMethodPicker } from "./fulfilment-method-picker";
import { PaymentDegradedPanel } from "./payment-degraded-panel";
import { QuoteSummary } from "./quote-summary";
import { RxHoldNotice } from "./rx-hold-notice";
import { ShippingAddressFields } from "./shipping-address-fields";

function newIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `checkout-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

type AddressErrors = Partial<Record<keyof ShippingAddressValues, string>>;

type SubmitError =
  | { kind: "email-verification" }
  | { kind: "degraded" }
  | {
      kind: "alert";
      message: string;
      refreshCart?: boolean;
      cartLink?: boolean;
    }
  | {
      kind: "generic";
      message: string;
      requestId?: string;
      signIn?: boolean;
    };

export interface CheckoutPageViewProps {
  phone: string;
  phoneHref: string;
  /** Server session hint for an early Rx verification warning; API is authority. */
  emailVerified?: boolean;
  clinicAddress?: string;
}

function quoteErrorMessage(error: unknown, phone: string): string {
  if (error instanceof AppError) return error.message;
  return `We could not calculate your order total just now. Please try again or call ${phone}.`;
}

export function CheckoutPageView({
  phone,
  phoneHref,
  emailVerified = true,
  clinicAddress,
}: CheckoutPageViewProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const cartQuery = useCart();
  const [method, setMethod] = useState<FulfilmentMethod>("ship");
  const [address, setAddress] = useState<ShippingAddressValues>({
    ...EMPTY_SHIPPING_ADDRESS,
  });
  const [addressErrors, setAddressErrors] = useState<AddressErrors>({});
  const [submitError, setSubmitError] = useState<SubmitError | null>(null);
  const lastInputRef = useRef<CheckoutRequestInput | null>(null);

  const cart = cartQuery.data;
  const parsedAddress = parseDeliveryAddress(address);
  const deliveryAddress = parsedAddress.success ? parsedAddress.data : undefined;
  const needsAddress = method === "ship";
  const cartReady = Boolean(cart && cart.items.length > 0);
  const canQuote = cartReady && (!needsAddress || Boolean(deliveryAddress));
  const quoteQuery = useQuote({
    fulfilmentMethod: method,
    shippingAddress: needsAddress ? deliveryAddress : undefined,
    enabled: canQuote,
  });

  const cleanedAddress = needsAddress && deliveryAddress ? deliveryAddress : undefined;
  const intent = [
    cart?.id ?? "",
    cart?.items.map((item) => `${item.id}:${item.quantity}`).join(",") ?? "",
    method,
    JSON.stringify(cleanedAddress ?? ""),
  ].join("|");
  const keyRef = useRef<{ intent: string; key: string } | null>(null);

  function ensureIdempotencyKey(): string {
    if (!keyRef.current || keyRef.current.intent !== intent) {
      keyRef.current = { intent, key: newIdempotencyKey() };
    }
    return keyRef.current.key;
  }

  function rotateIdempotencyKey(): void {
    keyRef.current = { intent, key: newIdempotencyKey() };
  }

  const mutation = useMutation({
    mutationFn: (variables: { input: CheckoutRequestInput; key: string }) =>
      placeOrder(variables.input, variables.key),
    onSuccess: (order) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.cart.root });
      void queryClient.invalidateQueries({ queryKey: queryKeys.orders.root });
      const rxOrder =
        order.status === "awaiting_prescription" ||
        (order.hasRxLines && !order.paymentUrl);
      if (rxOrder) {
        router.push(`/orders/${encodeURIComponent(order.id)}`);
        return;
      }
      const paymentUrl = safeHttpUrl(order.paymentUrl);
      if (paymentUrl) {
        assignLocation(paymentUrl);
        return;
      }
      // No hosted URL unexpectedly: the order detail page shows the payment
      // state and a phone fallback rather than inventing a success screen.
      router.push(`/orders/${encodeURIComponent(order.id)}`);
    },
    onError: (error) => {
      if (!(error instanceof AppError)) {
        setSubmitError({
          kind: "generic",
          message: `We could not place your order. Please try again or call ${phone}.`,
        });
        return;
      }
      if (error.code === "EMAIL_VERIFICATION_REQUIRED") {
        setSubmitError({ kind: "email-verification" });
        return;
      }
      if (error.code === "DEPENDENCY_UNAVAILABLE") {
        setSubmitError({ kind: "degraded" });
        return;
      }
      if (error.code === "STOCK_CHANGED") {
        setSubmitError({
          kind: "alert",
          message:
            error.message ||
            "Stock changed while you were checking out. Review your cart and try again.",
          refreshCart: true,
        });
        rotateIdempotencyKey();
        void queryClient.invalidateQueries({ queryKey: queryKeys.cart.root });
        void queryClient.invalidateQueries({
          queryKey: queryKeys.checkout.quote,
        });
        return;
      }
      if (error.code === "PRESCRIPTION_PENDING") {
        setSubmitError({
          kind: "alert",
          message:
            error.message ||
            "Choose the pet this prescription item is for before placing your order.",
          cartLink: true,
        });
        return;
      }
      if (error.code === "CURRENCY_MISMATCH") {
        setSubmitError({
          kind: "alert",
          message: error.message,
          cartLink: true,
        });
        return;
      }
      if (error.code === "IDEMPOTENCY_CONFLICT") {
        setSubmitError({
          kind: "alert",
          message:
            "Your checkout changed while you were placing the order. We've refreshed your cart and quote - please review and try again.",
          refreshCart: true,
        });
        rotateIdempotencyKey();
        void queryClient.invalidateQueries({ queryKey: queryKeys.cart.root });
        void queryClient.invalidateQueries({
          queryKey: queryKeys.checkout.quote,
        });
        return;
      }
      if (error.code === "UNAUTHENTICATED" || error.status === 401) {
        setSubmitError({
          kind: "generic",
          message: `${error.message} Please sign in again to continue.`,
          requestId: error.requestId || undefined,
          signIn: true,
        });
        return;
      }
      setSubmitError({
        kind: "generic",
        message: `${error.message} If this keeps happening, call ${phone}.`,
        requestId: error.requestId || undefined,
      });
    },
  });

  if (cartQuery.isPending) {
    return (
      <div className="space-y-4" aria-busy="true">
        <p role="status" className="sr-only">
          Loading your cart
        </p>
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (cartQuery.isError || !cart) {
    const error = cartQuery.error;
    if (
      error instanceof AppError &&
      (error.code === "UNAUTHENTICATED" || error.status === 401)
    ) {
      return (
        <StatePanel
          title="Sign in to check out"
          description="Your cart is saved to your account. Sign in to continue to checkout."
          phone={phone}
          phoneHref={phoneHref}
          action={
            <Button asChild variant="primary">
              <Link href="/login?returnTo=%2Fcheckout">Sign in</Link>
            </Button>
          }
        />
      );
    }
    return (
      <StatePanel
        title="Checkout is temporarily unavailable"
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
    return (
      <StatePanel
        title="Your cart is empty"
        description="Add items from the store before checking out."
        phone={phone}
        phoneHref={phoneHref}
        action={
          <Button asChild variant="primary">
            <Link href="/store">
              <ShoppingCart aria-hidden="true" />
              Browse the store
            </Link>
          </Button>
        }
      />
    );
  }

  const quote = quoteQuery.data;
  const isRx = cart.items.some((item) => item.requiresPrescription);
  const blockers = quote?.checkoutBlockers ?? [];
  const submitDisabled =
    mutation.isPending ||
    (canQuote && (quoteQuery.isPending || quoteQuery.isFetching)) ||
    (canQuote && quoteQuery.isError) ||
    blockers.length > 0;

  function handleAddressChange(
    field: keyof ShippingAddressValues,
    value: string,
  ) {
    setAddress((previous) => ({ ...previous, [field]: value }));
    setAddressErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  }

  function handlePlaceOrder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitDisabled) return;
    const parsed = parseDeliveryAddress(address);
    if (needsAddress && !parsed.success) {
      setAddressErrors(parsed.errors);
      return;
    }
    if (!quote || quote.checkoutBlockers.length > 0) return;
    setSubmitError(null);
    const input: CheckoutRequestInput = {
      fulfilmentMethod: method,
      ...(needsAddress && parsed.success
        ? { shippingAddress: parsed.data }
        : {}),
    };
    lastInputRef.current = input;
    mutation.mutate({ input, key: ensureIdempotencyKey() });
  }

  function retryPayment() {
    const input = lastInputRef.current;
    if (!input) return;
    mutation.mutate({
      input,
      key: keyRef.current?.key ?? ensureIdempotencyKey(),
    });
  }

  function refreshCartAndQuote() {
    void queryClient.invalidateQueries({ queryKey: queryKeys.cart.root });
    void queryClient.invalidateQueries({ queryKey: queryKeys.checkout.quote });
    void quoteQuery.refetch();
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
      <form
        onSubmit={handlePlaceOrder}
        noValidate
        className="min-w-0 space-y-6"
      >
        <section className="space-y-4 rounded-lg border border-border-primary bg-bg-elevated p-5 sm:p-6">
          <FulfilmentMethodPicker
            value={method}
            onChange={(next) => {
              setMethod(next);
              setSubmitError(null);
            }}
            clinicAddress={clinicAddress}
            phone={phone}
            phoneHref={phoneHref}
          />

          {needsAddress ? (
            <div className="space-y-2">
              <h2 className="text-sm font-semibold text-text-primary">
                Delivery address
              </h2>
              <ShippingAddressFields
                values={address}
                errors={addressErrors}
                onChange={handleAddressChange}
                disabled={mutation.isPending}
              />
            </div>
          ) : null}
        </section>

        {isRx ? <RxHoldNotice /> : null}

        {!emailVerified && isRx && submitError?.kind !== "email-verification" ? (
          <EmailVerificationNotice
            phone={phone}
            phoneHref={phoneHref}
            reason="rx"
          />
        ) : null}

        {submitError?.kind === "email-verification" ? (
          <EmailVerificationNotice
            phone={phone}
            phoneHref={phoneHref}
            reason="checkout"
          />
        ) : null}

        {submitError?.kind === "degraded" ? (
          <PaymentDegradedPanel
            phone={phone}
            phoneHref={phoneHref}
            onRetry={retryPayment}
            isRetrying={mutation.isPending}
          />
        ) : null}

        {submitError?.kind === "alert" ? (
          <div
            role="alert"
            className="space-y-2 rounded-md border border-error-border bg-error-bg p-4 text-sm text-error"
          >
            <p>{submitError.message}</p>
            <div className="flex flex-wrap items-center gap-3">
              {submitError.refreshCart ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={refreshCartAndQuote}
                >
                  <RefreshCw aria-hidden="true" />
                  Refresh cart and quote
                </Button>
              ) : null}
              {submitError.cartLink ? (
                <Link
                  href="/cart"
                  className="inline-flex min-h-9 items-center font-semibold text-brand underline-offset-4 hover:underline"
                >
                  Go to cart
                </Link>
              ) : null}
              <a
                href={phoneHref}
                className="inline-flex min-h-9 items-center gap-1.5 font-semibold text-brand underline-offset-4 hover:underline"
              >
                <Phone aria-hidden="true" className="size-4" />
                Call {phone}
              </a>
            </div>
          </div>
        ) : null}

        {submitError?.kind === "generic" ? (
          <div
            role="alert"
            className="space-y-2 rounded-md border border-error-border bg-error-bg p-4 text-sm text-error"
          >
            <p>{submitError.message}</p>
            {submitError.requestId ? (
              <p className="text-xs text-text-secondary">
                Support reference:{" "}
                <span className="font-mono">{submitError.requestId}</span>
              </p>
            ) : null}
            <div className="flex flex-wrap items-center gap-3">
              {submitError.signIn ? (
                <Link
                  href="/login?returnTo=%2Fcheckout"
                  className="inline-flex min-h-9 items-center font-semibold text-brand underline-offset-4 hover:underline"
                >
                  Sign in
                </Link>
              ) : null}
              <a
                href={phoneHref}
                className="inline-flex min-h-9 items-center gap-1.5 font-semibold text-brand underline-offset-4 hover:underline"
              >
                <Phone aria-hidden="true" className="size-4" />
                Call {phone}
              </a>
            </div>
          </div>
        ) : null}

        <div className="space-y-2">
          <Button
            type="submit"
            variant="primary"
            size="lg"
            disabled={submitDisabled}
            aria-busy={mutation.isPending}
            className="w-full sm:w-auto"
          >
            {mutation.isPending
              ? "Placing order..."
              : isRx
                ? "Place order for vet review"
                : "Place order"}
          </Button>
          <p className="text-xs text-text-secondary">
            You&apos;ll complete payment on our secure payment provider&apos;s
            page. Card details never touch this site.
          </p>
        </div>
      </form>

      <aside className="min-w-0 lg:sticky lg:top-24">
        <div className="space-y-4 rounded-lg border border-border-primary bg-bg-elevated p-5">
          <h2 className="text-lg font-semibold text-text-primary">
            Order summary
          </h2>

          {needsAddress && !deliveryAddress ? (
            <p className="text-sm text-text-secondary">
              Enter your delivery address to see your order total.
            </p>
          ) : quoteQuery.isPending ? (
            <div className="space-y-3" aria-busy="true">
              <p role="status" className="sr-only">
                Calculating your order total
              </p>
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          ) : quoteQuery.isError ? (
            <div
              role="alert"
              className="space-y-3 rounded-md border border-error-border bg-error-bg p-3 text-sm text-error"
            >
              <p>{quoteErrorMessage(quoteQuery.error, phone)}</p>
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void quoteQuery.refetch()}
                  disabled={quoteQuery.isFetching}
                >
                  <RefreshCw aria-hidden="true" />
                  Try again
                </Button>
                <a
                  href={phoneHref}
                  className="inline-flex min-h-9 items-center font-semibold text-brand underline-offset-4 hover:underline"
                >
                  Call {phone}
                </a>
              </div>
            </div>
          ) : quote ? (
            <>
              <QuoteSummary quote={quote} />
              <CheckoutBlockers
                blockers={blockers}
                phone={phone}
                phoneHref={phoneHref}
              />
            </>
          ) : null}

          <Link
            href="/cart"
            className="inline-flex min-h-11 items-center text-sm font-medium text-brand underline-offset-4 hover:underline"
          >
            Edit your cart
          </Link>
        </div>
      </aside>
    </div>
  );
}
