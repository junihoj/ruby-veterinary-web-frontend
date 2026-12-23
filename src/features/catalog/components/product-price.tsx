import { formatMoney } from "@/shared/lib/format-money";
import { cn } from "@/shared/utils/cn";

export interface ProductPriceProps {
  amount: string | null | undefined;
  currency: string | null | undefined;
  /** e.g. "From" for variable products/cards. */
  prefix?: string;
  compareAtPrice?: string | null;
  className?: string;
}

export function ProductPrice({
  amount,
  currency,
  prefix,
  compareAtPrice,
  className,
}: ProductPriceProps) {
  const hasAmount = Boolean(amount && amount.trim().length > 0);
  return (
    <p className={cn("flex flex-wrap items-baseline gap-2", className)}>
      <span className="text-lg font-semibold text-text-primary">
        {prefix && hasAmount ? `${prefix} ` : null}
        {formatMoney(amount, currency)}
      </span>
      {compareAtPrice ? (
        <span className="text-sm text-text-secondary line-through">
          {formatMoney(compareAtPrice, currency)}
        </span>
      ) : null}
    </p>
  );
}
