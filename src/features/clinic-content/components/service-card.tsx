import Link from "next/link";
import { ArrowRight, Phone } from "lucide-react";

import { Badge, Button, Card, CardContent } from "@/shared/components";
import { formatBaselinePrice } from "@/shared/lib/format-money";
import { cn } from "@/shared/utils/cn";

import type { ServiceSummary } from "../api/types";

export interface ServiceCardProps {
  service: ServiceSummary;
  phoneHref?: string;
  phoneLabel?: string;
  className?: string;
}

function categoryLabel(category: string): string {
  return category
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function ServiceCard({
  service,
  phoneHref,
  phoneLabel,
  className,
}: ServiceCardProps) {
  const isUrgent = /urgent|emergency/i.test(service.category);
  const imageUrl = service.image?.url;
  const alt = service.image?.decorative
    ? ""
    : service.image?.altText || service.name;

  return (
    <Card
      className={cn(
        "flex h-full flex-col overflow-hidden",
        isUrgent && "border-l-4 border-l-brand",
        className,
      )}
    >
      {imageUrl ? (
        <div className="aspect-[16/10] overflow-hidden bg-bg-secondary">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageUrl}
            alt={alt}
            loading="lazy"
            className="h-full w-full object-cover"
          />
        </div>
      ) : null}
      <CardContent className="flex flex-1 flex-col gap-3 pt-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">{categoryLabel(service.category)}</Badge>
          {service.featured ? <Badge variant="outline">Featured</Badge> : null}
        </div>
        <h3 className="text-xl font-semibold tracking-tight text-text-primary">
          <Link
            href={`/services/${service.slug}`}
            className="outline-none hover:text-brand focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {service.name}
          </Link>
        </h3>
        <p className="text-sm leading-relaxed text-text-secondary">
          {service.summary}
        </p>
        <div className="mt-auto space-y-3 pt-2">
          <p className="text-sm font-semibold text-sage-700 dark:text-sage-300">
            From {formatBaselinePrice(service.baselinePrice, service.currency)}
            <span className="block text-xs font-normal text-text-secondary">
              Baseline price - final quote confirmed at consult
            </span>
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="secondary" size="sm">
              <Link href={`/services/${service.slug}`}>
                Details <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
            {isUrgent && phoneHref ? (
              <Button asChild variant="brand-emergency" size="sm">
                <a href={phoneHref}>
                  <Phone aria-hidden="true" />
                  {phoneLabel ? `Call ${phoneLabel}` : "Call now"}
                </a>
              </Button>
            ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
