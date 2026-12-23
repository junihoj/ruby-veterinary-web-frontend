"use client";

import Link from "next/link";
import { CheckCircle2, ShoppingCart } from "lucide-react";
import { useId, useState } from "react";

import { useAuthSession } from "@/features/auth";
import { AppError } from "@/shared/api/errors";
import { Button, Label } from "@/shared/components";
import { buildLoginHref } from "@/shared/lib/safe-redirect";
import { cn } from "@/shared/utils/cn";

import type { AddCartItemInput } from "../api/schemas";
import type { CartItemComponentInput } from "../api/types";
import { useAddCartItem } from "../hooks/use-cart";
import { useCartPets } from "../hooks/use-cart-pets";

export interface AddToCartPanelProps {
  variantId?: string | null;
  components?: readonly CartItemComponentInput[];
  quantity: number;
  requiresPrescription: boolean;
  disabled?: boolean;
  disabledReason?: string;
  /** Path (with query) to return to after a sign-in redirect. */
  returnTo: string;
  phone: string;
  phoneHref: string;
  size?: "default" | "lg";
  onAdded?: () => void;
  className?: string;
}

interface PanelError {
  message: string;
  signIn?: boolean;
  showPhone?: boolean;
}

function describeAddError(error: unknown, phone: string): PanelError {
  if (!(error instanceof AppError)) {
    return {
      message: `We could not add this item to your cart. Please try again or call ${phone}.`,
      showPhone: true,
    };
  }
  if (error.code === "UNAUTHENTICATED" || error.code === "SESSION_EXPIRED") {
    return {
      message: "Please sign in to add items to your cart.",
      signIn: true,
    };
  }
  if (error.code === "PET_REQUIRED_FOR_PRESCRIPTION") {
    return { message: "Choose a pet for this prescription item." };
  }
  if (error.code === "STOCK_CHANGED") {
    return {
      message:
        error.message ||
        "The available stock changed. Choose a lower quantity or try again.",
    };
  }
  if (error.status === 404 || error.code === "RESOURCE_NOT_FOUND") {
    return {
      message: "This item is no longer available.",
      showPhone: true,
    };
  }
  if (error.code === "VALIDATION_FAILED" || error.code === "CURRENCY_MISMATCH") {
    return { message: error.message };
  }
  if (error.status >= 500) {
    return {
      message: `${error.message} If you need help now, call ${phone}.`,
      showPhone: true,
    };
  }
  return { message: error.message };
}

/**
 * Add-to-cart button island used on the product detail page. It is the only
 * place that adds items (cards link to the PDP), handles signed-out prompts,
 * prescription pet claims and plain-language error states.
 */
export function AddToCartPanel({
  variantId,
  components,
  quantity,
  requiresPrescription,
  disabled = false,
  disabledReason,
  returnTo,
  phone,
  phoneHref,
  size = "lg",
  onAdded,
  className,
}: AddToCartPanelProps) {
  const petSelectId = useId();
  const session = useAuthSession();
  const authenticated =
    session.data?.authenticated === true &&
    session.data.user?.kind === "client";
  const petsQuery = useCartPets(authenticated && requiresPrescription);
  const pets = petsQuery.data ?? [];
  const addMutation = useAddCartItem();
  const [selectedPetId, setSelectedPetId] = useState("");
  const [error, setError] = useState<PanelError | null>(null);
  const [added, setAdded] = useState(false);
  const selectedPet = pets.some((pet) => pet.id === selectedPetId)
    ? selectedPetId
    : "";

  const loginHref = buildLoginHref(returnTo, "/store");
  const hasSelection =
    Boolean(variantId) || Boolean(components && components.length > 0);
  const petReady =
    !requiresPrescription ||
    (petsQuery.isSuccess && pets.length > 0 && selectedPet.length > 0);
  const submitDisabled =
    disabled ||
    !hasSelection ||
    !petReady ||
    addMutation.isPending;

  function handleAdd() {
    if (submitDisabled) return;
    setError(null);
    setAdded(false);
    const payload: AddCartItemInput = {
      quantity,
      ...(variantId ? { variantId } : {}),
      ...(components && components.length > 0
        ? { components: [...components] }
        : {}),
      ...(requiresPrescription && selectedPet ? { petId: selectedPet } : {}),
    };
    addMutation.mutate(payload, {
      onSuccess: () => {
        setAdded(true);
        onAdded?.();
      },
      onError: (mutationError) => {
        setError(describeAddError(mutationError, phone));
      },
    });
  }

  if (session.isPending) {
    return (
      <div className={cn("space-y-2", className)}>
        <Button
          type="button"
          variant="primary"
          size={size}
          disabled
          aria-busy="true"
        >
          <ShoppingCart aria-hidden="true" />
          Add to cart
        </Button>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className={cn("space-y-2", className)}>
        <Button asChild variant="primary" size={size}>
          <Link href={loginHref}>
            <ShoppingCart aria-hidden="true" />
            Sign in to add to cart
          </Link>
        </Button>
        <p className="text-xs text-text-secondary">
          You&apos;ll return to this product after signing in.
        </p>
      </div>
    );
  }

  return (
    <div className={cn("space-y-3", className)}>
      {requiresPrescription ? (
        <div className="space-y-2">
          <Label htmlFor={petSelectId} className="text-text-primary">
            Which pet is this prescription for?
          </Label>
          {petsQuery.isPending ? (
            <p role="status" className="text-sm text-text-secondary">
              Loading your pets...
            </p>
          ) : pets.length === 0 ? (
            <div className="space-y-1.5 rounded-md border border-warning-border bg-warning-bg p-3 text-sm text-warning">
              <p>
                No pets are on your account yet. Pets appear after the clinic
                registers them at intake or your first visit.
              </p>
              <p className="flex flex-wrap gap-x-4 gap-y-1">
                <Link
                  href="/account/pets"
                  className="inline-flex min-h-9 items-center font-semibold underline underline-offset-4"
                >
                  View your pets
                </Link>
                <a
                  href={phoneHref}
                  className="inline-flex min-h-9 items-center font-semibold underline underline-offset-4"
                >
                  Call {phone}
                </a>
              </p>
            </div>
          ) : (
            <select
              id={petSelectId}
              value={selectedPet}
              onChange={(event) => {
                setSelectedPetId(event.target.value);
                setError(null);
              }}
              className="h-11 w-full rounded-md border border-border-primary bg-bg-primary px-3 text-sm text-text-primary outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <option value="">Select a pet</option>
              {pets.map((pet) => (
                <option key={pet.id} value={pet.id}>
                  {pet.name}
                </option>
              ))}
            </select>
          )}
          <p className="text-xs text-text-secondary">
            Our vet reviews prescription orders before payment. We&apos;ll email
            you when the order is approved and a payment link is ready.
          </p>
        </div>
      ) : null}

      <Button
        type="button"
        variant="primary"
        size={size}
        onClick={handleAdd}
        disabled={submitDisabled}
        aria-busy={addMutation.isPending}
      >
        <ShoppingCart aria-hidden="true" />
        {addMutation.isPending ? "Adding to cart..." : "Add to cart"}
      </Button>

      {disabled && disabledReason ? (
        <p className="text-sm text-text-secondary">{disabledReason}</p>
      ) : null}

      {added ? (
        <p
          role="status"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-success"
        >
          <CheckCircle2 aria-hidden="true" className="size-4" />
          Added to cart.
        </p>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="space-y-1.5 rounded-md border border-error-border bg-error-bg p-3 text-sm text-error"
        >
          <p>{error.message}</p>
          {error.signIn ? (
            <Link
              href={loginHref}
              className="inline-flex min-h-9 items-center font-semibold underline underline-offset-4"
            >
              Sign in
            </Link>
          ) : null}
          {error.showPhone ? (
            <a
              href={phoneHref}
              className="inline-flex min-h-9 items-center font-semibold underline underline-offset-4"
            >
              Call {phone}
            </a>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
