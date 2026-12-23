"use client";

import { ImageIcon } from "lucide-react";
import { useState } from "react";

import { cn } from "@/shared/utils/cn";

import type { ResolvedProductMedia } from "../api/types";

export interface ProductMediaGalleryProps {
  media: readonly ResolvedProductMedia[];
  productName: string;
}

function imageAlt(item: ResolvedProductMedia, productName: string): string {
  if (item.decorative) return "";
  return item.altText.trim() || productName;
}

/** PDP gallery using resolved signed media URLs with a safe placeholder. */
export function ProductMediaGallery({
  media,
  productName,
}: ProductMediaGalleryProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const safeIndex = Math.min(selectedIndex, Math.max(0, media.length - 1));
  const selected = media[safeIndex];
  const selectedUrl = selected?.url ?? null;

  return (
    <div className="space-y-3">
      <div className="flex aspect-square items-center justify-center overflow-hidden rounded-xl border border-border-primary bg-bg-secondary">
        {selectedUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={selectedUrl}
            alt={
              selected ? imageAlt(selected, productName) : productName
            }
            className="size-full object-cover"
          />
        ) : (
          <span className="flex flex-col items-center gap-2 p-6 text-center text-text-secondary">
            <ImageIcon aria-hidden="true" className="size-10" />
            <span className="text-sm">
              {media.length > 0
                ? "Image unavailable right now"
                : "No product image"}
            </span>
          </span>
        )}
      </div>

      {media.length > 1 ? (
        <ul className="flex flex-wrap gap-2" aria-label="Product images">
          {media.map((item, index) => {
            const active = index === safeIndex;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setSelectedIndex(index)}
                  aria-label={`Show image ${index + 1} of ${media.length}`}
                  aria-pressed={active}
                  className={cn(
                    "flex size-16 items-center justify-center overflow-hidden rounded-md border bg-bg-secondary outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                    active ? "border-primary" : "border-border-primary",
                  )}
                >
                  {item.url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.url}
                      alt=""
                      className="size-full object-cover"
                    />
                  ) : (
                    <ImageIcon
                      aria-hidden="true"
                      className="size-5 text-text-secondary"
                    />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
