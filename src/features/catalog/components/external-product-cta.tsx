import { ExternalLink } from "lucide-react";

import { Button } from "@/shared/components";
import { safeHttpUrl } from "@/shared/lib/format";

export interface ExternalProductCtaProps {
  externalUrl: string | null;
  buttonText: string | null;
  productName: string;
  phone: string;
  phoneHref: string;
}

/**
 * External products are fulfilled by a partner. Only absolute http(s) links
 * are followed; a missing/unsafe URL degrades to a plain clinic phone fallback.
 */
export function ExternalProductCta({
  externalUrl,
  buttonText,
  productName,
  phone,
  phoneHref,
}: ExternalProductCtaProps) {
  const href = safeHttpUrl(externalUrl);
  if (!href) {
    return (
      <div className="space-y-2 rounded-md border border-warning-border bg-warning-bg p-4 text-sm text-warning">
        <p>
          This partner product cannot be ordered from our site right now.
        </p>
        <a
          href={phoneHref}
          className="inline-flex min-h-9 items-center font-semibold underline underline-offset-4"
        >
          Call {phone} for help
        </a>
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <Button asChild variant="primary" size="lg">
        <a href={href} target="_blank" rel="noopener noreferrer">
          {buttonText?.trim() || `View ${productName} on partner site`}
          <ExternalLink aria-hidden="true" />
        </a>
      </Button>
      <p className="text-xs text-text-secondary">
        You will leave Ruby Veterinary Clinic&apos;s site to complete this
        order with our partner.
      </p>
    </div>
  );
}
