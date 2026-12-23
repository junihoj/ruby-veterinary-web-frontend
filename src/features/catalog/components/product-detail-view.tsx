"use client";

import Link from "next/link";
import { ArrowLeft, Download, Phone, ShieldAlert } from "lucide-react";
import { useMemo, useState } from "react";

import { AddToCartPanel } from "@/features/cart";
import {
  Button,
  Card,
  CardContent,
  MarkdownBody,
  QuantityStepper,
} from "@/shared/components";
import { buildProductFacetLinks } from "../api/schemas";
import type {
  CatalogFacet,
  CompositeOptionMeta,
  ProductDetail,
  ProductVariant,
  ResolvedProductMedia,
} from "../api/types";
import { CompositeBuilder } from "./composite-builder";
import { ExternalProductCta } from "./external-product-cta";
import { GroupedMembers } from "./grouped-members";
import { ProductMediaGallery } from "./product-media-gallery";
import { ProductPrice } from "./product-price";
import { RxBadge } from "./rx-badge";
import { StockState } from "./stock-state";
import { VariantPicker } from "./variant-picker";

export interface ProductDetailViewProps {
  product: ProductDetail;
  media: readonly ResolvedProductMedia[];
  facets: readonly CatalogFacet[];
  optionMeta: Record<string, CompositeOptionMeta>;
  phone: string;
  phoneHref: string;
  /** Path (with query) to return to after a sign-in redirect. */
  returnTo: string;
}

function pickInitialVariant(
  variants: readonly ProductVariant[],
): ProductVariant | null {
  if (variants.length === 0) return null;
  const active = variants.filter((variant) => variant.active);
  const defaultVariant =
    active.find((variant) => variant.isDefault) ?? active[0] ?? null;
  if (defaultVariant) return defaultVariant;
  return variants.find((variant) => variant.isDefault) ?? variants[0] ?? null;
}

function variantMaxQuantity(variant: ProductVariant | null): number {
  if (!variant || !variant.active || variant.availableQuantity <= 0) return 1;
  return Math.min(999, variant.availableQuantity);
}

export function ProductDetailView({
  product,
  media,
  facets,
  optionMeta,
  phone,
  phoneHref,
  returnTo,
}: ProductDetailViewProps) {
  const isGrouped = product.productType === "grouped";
  const isExternal = product.productType === "external";
  const isComposite = product.productType === "composite";
  const isVariable = product.productType === "variable";
  const isSimple = product.productType === "simple";

  const initialVariant = useMemo(
    () => (isSimple || isVariable ? pickInitialVariant(product.variants) : null),
    [isSimple, isVariable, product.variants],
  );
  const [selectedVariantId, setSelectedVariantId] = useState(
    initialVariant?.id ?? "",
  );
  const [quantity, setQuantity] = useState(1);
  const [selectedOptionIds, setSelectedOptionIds] = useState<
    Record<string, string[]>
  >({});

  const selectedVariant =
    product.variants.find((variant) => variant.id === selectedVariantId) ??
    initialVariant;

  const orderedSlots = useMemo(
    () => [...product.slots].sort((left, right) => left.position - right.position),
    [product.slots],
  );

  const compositeComponents = useMemo(() => {
    if (!isComposite) return [];
    const components: Array<{
      slotId: string;
      productId: string;
      variantId: string;
      quantity: number;
    }> = [];
    for (const slot of orderedSlots) {
      const selected = selectedOptionIds[slot.id] ?? [];
      for (const optionId of selected) {
        const option = slot.options.find((candidate) => candidate.id === optionId);
        if (!option) continue;
        const variantId =
          option.variantId ?? optionMeta[option.id]?.variantId ?? null;
        if (!variantId) continue;
        components.push({
          slotId: slot.id,
          productId: option.productId,
          variantId,
          quantity: option.quantity,
        });
      }
    }
    return components;
  }, [isComposite, orderedSlots, optionMeta, selectedOptionIds]);

  const compositeRxSelected = useMemo(() => {
    if (!isComposite) return false;
    if (product.requiresPrescription) return true;
    for (const slot of orderedSlots) {
      const selected = selectedOptionIds[slot.id] ?? [];
      for (const optionId of selected) {
        if (optionMeta[optionId]?.requiresPrescription) return true;
      }
    }
    return false;
  }, [isComposite, optionMeta, orderedSlots, product.requiresPrescription, selectedOptionIds]);

  const compositeMinSatisfied = useMemo(() => {
    if (!isComposite) return false;
    return orderedSlots.every((slot) => {
      const count = (selectedOptionIds[slot.id] ?? []).length;
      return count >= slot.minSelect && count <= slot.maxSelect;
    });
  }, [isComposite, orderedSlots, selectedOptionIds]);

  const compositeHasOptionMeta = useMemo(() => {
    if (!isComposite) return true;
    for (const slot of orderedSlots) {
      const selected = selectedOptionIds[slot.id] ?? [];
      for (const optionId of selected) {
        const slotOption = slot.options.find(
          (candidate) => candidate.id === optionId,
        );
        if (!slotOption) return false;
        const variantId =
          slotOption.variantId ?? optionMeta[optionId]?.variantId ?? null;
        if (!variantId) return false;
      }
    }
    return true;
  }, [isComposite, optionMeta, orderedSlots, selectedOptionIds]);

  const compositeFixedVariant =
    isComposite && product.pricingMode === "fixed"
      ? pickInitialVariant(product.variants)
      : null;

  const rxSelected = isComposite
    ? compositeRxSelected
    : product.requiresPrescription || product.requiresPetClaim;

  const facetLinks = buildProductFacetLinks(facets, product.facets);
  const hasFacetLinks = facetLinks.length > 0;

  function toggleCompositeOption(slotId: string, optionId: string) {
    setSelectedOptionIds((previous) => {
      const slot = orderedSlots.find((candidate) => candidate.id === slotId);
      if (!slot) return previous;
      const current = previous[slotId] ?? [];
      if (slot.maxSelect === 1) {
        const next = current.includes(optionId) ? [] : [optionId];
        return { ...previous, [slotId]: next };
      }
      if (current.includes(optionId)) {
        return {
          ...previous,
          [slotId]: current.filter((value) => value !== optionId),
        };
      }
      if (current.length >= slot.maxSelect) return previous;
      return { ...previous, [slotId]: [...current, optionId] };
    });
  }

  const addToCartSection = (() => {
    if (isGrouped) {
      return (
        <GroupedMembers members={product.members} currency={product.currency} />
      );
    }
    if (isExternal) {
      return (
        <ExternalProductCta
          externalUrl={product.externalUrl}
          buttonText={product.buttonText}
          productName={product.name}
          phone={phone}
          phoneHref={phoneHref}
        />
      );
    }

    if (isComposite) {
      const disabled =
        !product.purchasable ||
        !compositeMinSatisfied ||
        !compositeHasOptionMeta ||
        (product.pricingMode === "fixed" && !compositeFixedVariant);
      const disabledReason = !product.purchasable
        ? `This bundle is not available to order online right now. Call ${phone} for help.`
        : !compositeMinSatisfied
          ? "Choose the required options above to continue."
          : !compositeHasOptionMeta
            ? `One of your selections is unavailable right now. Call ${phone} for help.`
            : product.pricingMode === "fixed" && !compositeFixedVariant
              ? `This bundle is not available to order online right now. Call ${phone} for help.`
              : undefined;
      return (
        <div className="space-y-4">
          <CompositeBuilder
            slots={product.slots}
            selectedOptionIds={selectedOptionIds}
            optionMeta={optionMeta}
            currency={product.currency}
            onToggle={toggleCompositeOption}
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-medium text-text-primary">
              Quantity
            </span>
            <QuantityStepper
              value={quantity}
              onChange={setQuantity}
              label={product.name}
              min={1}
              max={999}
            />
          </div>
          <AddToCartPanel
            variantId={compositeFixedVariant?.id ?? null}
            components={compositeComponents}
            quantity={quantity}
            requiresPrescription={compositeRxSelected}
            disabled={disabled}
            disabledReason={disabledReason}
            returnTo={returnTo}
            phone={phone}
            phoneHref={phoneHref}
          />
        </div>
      );
    }

    // simple / variable
    if (!product.purchasable || product.variants.length === 0) {
      return (
        <div className="space-y-3 rounded-lg border border-border-primary bg-bg-secondary p-4">
          <p className="text-sm text-text-primary">
            This item is not available to order online right now.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button asChild variant="outline" size="sm">
              <a href={phoneHref}>
                <Phone aria-hidden="true" />
                Call {phone}
              </a>
            </Button>
          </div>
          <AddToCartPanel
            variantId={null}
            quantity={quantity}
            requiresPrescription={rxSelected}
            disabled
            disabledReason="This item is not available to order online right now."
            returnTo={returnTo}
            phone={phone}
            phoneHref={phoneHref}
          />
        </div>
      );
    }

    const unavailable =
      !selectedVariant ||
      !selectedVariant.active ||
      selectedVariant.availableQuantity <= 0;
    const maxQuantity = variantMaxQuantity(selectedVariant);
    const disabledReason = unavailable
      ? selectedVariant && !selectedVariant.active
        ? "This option is currently unavailable."
        : "This option is out of stock right now."
      : undefined;

    return (
      <div className="space-y-4">
        {isVariable ? (
          <VariantPicker
            variants={product.variants}
            selectedVariantId={selectedVariant?.id ?? ""}
            onSelect={(variantId) => {
              setSelectedVariantId(variantId);
              setQuantity(1);
            }}
          />
        ) : null}

        {selectedVariant ? (
          <div className="space-y-2 rounded-lg border border-border-primary bg-bg-secondary p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-text-primary">
                {selectedVariant.name}
              </p>
              <ProductPrice
                amount={selectedVariant.price}
                currency={selectedVariant.currency}
                compareAtPrice={selectedVariant.compareAtPrice}
              />
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-secondary">
              <span className="font-mono">{selectedVariant.sku}</span>
              <StockState
                availableQuantity={selectedVariant.availableQuantity}
                active={selectedVariant.active}
                className="text-xs"
              />
            </div>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="text-sm font-medium text-text-primary">
            Quantity
          </label>
          <QuantityStepper
            value={Math.min(quantity, maxQuantity)}
            onChange={(next) => setQuantity(Math.min(next, maxQuantity))}
            label={product.name}
            min={1}
            max={maxQuantity}
            disabled={unavailable}
          />
        </div>

        <AddToCartPanel
          variantId={selectedVariant?.id ?? null}
          quantity={Math.min(quantity, maxQuantity)}
          requiresPrescription={rxSelected}
          disabled={unavailable}
          disabledReason={disabledReason}
          returnTo={returnTo}
          phone={phone}
          phoneHref={phoneHref}
        />
      </div>
    );
  })();

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/store"
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-brand underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to the store
        </Link>
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:items-start">
        <div className="min-w-0 space-y-8">
          <ProductMediaGallery media={media} productName={product.name} />

          {product.descriptionMd ? (
            <section aria-labelledby="product-description-heading" className="space-y-3">
              <h2
                id="product-description-heading"
                className="text-xl font-semibold text-text-primary"
              >
                About this product
              </h2>
              <MarkdownBody content={product.descriptionMd} />
            </section>
          ) : null}
        </div>

        <div className="min-w-0 space-y-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Link
                href={`/store/category/${product.category.slug}`}
                className="font-medium text-brand underline-offset-4 hover:underline"
              >
                {product.category.name}
              </Link>
              {product.requiresPrescription || (isComposite && compositeRxSelected) ? (
                <RxBadge />
              ) : null}
              {product.productType === "external" ? (
                <span className="inline-flex items-center rounded-full border border-border-primary bg-bg-secondary px-2.5 py-0.5 text-xs font-medium text-text-secondary">
                  Partner site
                </span>
              ) : null}
            </div>
            <h1 className="text-3xl font-semibold tracking-tight text-text-primary sm:text-4xl">
              {product.name}
            </h1>
            <p className="text-base leading-relaxed text-text-secondary">
              {product.summary}
            </p>
            {!isExternal && !isGrouped ? (
              <ProductPrice
                amount={
                  isSimple || isVariable
                    ? (selectedVariant?.price ?? product.fromPrice)
                    : product.fromPrice
                }
                currency={
                  isSimple || isVariable
                    ? (selectedVariant?.currency ?? product.currency)
                    : product.currency
                }
                prefix={
                  isComposite
                    ? "From"
                    : isVariable && !selectedVariant
                      ? "From"
                      : undefined
                }
                className="text-xl"
              />
            ) : null}
          </div>

          {rxSelected ? (
            <div className="flex items-start gap-3 rounded-lg border border-warning-border bg-warning-bg p-4 text-sm text-warning">
              <ShieldAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
              <div className="space-y-1">
                <p className="font-semibold">Prescription required</p>
                <p>
                  Our vet reviews this order before payment. We&apos;ll email you
                  when it is approved and a payment link is ready. Prescription
                  items need the pet they are for.
                </p>
              </div>
            </div>
          ) : null}

          {product.isVirtual || product.isDownloadable ? (
            <div className="flex items-start gap-3 rounded-lg border border-border-primary bg-bg-secondary p-4 text-sm text-text-secondary">
              <Download aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-sage-600" />
              <div className="space-y-1">
                <p className="font-semibold text-text-primary">
                  Digital product
                </p>
                <p>
                  Once payment is confirmed, this item is available in your order
                  downloads.
                </p>
              </div>
            </div>
          ) : null}

          <Card>
            <CardContent className="space-y-5 p-5 sm:p-6">
              <h2 className="text-lg font-semibold text-text-primary">
                {isGrouped
                  ? "Bundle contents"
                  : isExternal
                    ? "Order from our partner"
                    : "Purchase"}
              </h2>
              {isComposite ? (
                <div className="space-y-2">
                  <ProductPrice
                    amount={product.fromPrice}
                    currency={product.currency}
                    prefix="From"
                  />
                  <p className="text-sm text-text-secondary">
                    {product.pricingMode === "fixed"
                      ? "This box has a fixed price. Choose the options included in your box."
                      : "The price is the total of the options you choose."}
                  </p>
                </div>
              ) : null}
              {addToCartSection}
            </CardContent>
          </Card>

          {hasFacetLinks ? (
            <section aria-labelledby="product-facets-heading" className="space-y-2">
              <h2
                id="product-facets-heading"
                className="text-sm font-semibold uppercase tracking-wide text-text-secondary"
              >
                Browse similar
              </h2>
              <ul className="flex flex-wrap gap-2">
                {facetLinks.map((link) => (
                  <li key={`${link.href}-${link.label}`}>
                    <Link
                      href={link.href}
                      className="inline-flex min-h-9 items-center rounded-full border border-border-primary bg-bg-elevated px-3 text-xs font-medium text-text-primary hover:border-primary hover:text-brand"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
