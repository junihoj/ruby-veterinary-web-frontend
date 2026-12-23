import { cn } from "@/shared/utils/cn";

export interface StockStateProps {
  availableQuantity: number;
  active?: boolean;
  className?: string;
}

/**
 * Honest stock display using the API's available quantity. No invented
 * low-stock thresholds: either in stock with the available count or out.
 */
export function StockState({
  availableQuantity,
  active = true,
  className,
}: StockStateProps) {
  const inStock = active && availableQuantity > 0;
  return (
    <p
      className={cn(
        "text-sm font-medium",
        inStock ? "text-success" : "text-error",
        className,
      )}
    >
      {inStock
        ? `${availableQuantity} available`
        : active
          ? "Out of stock"
          : "Currently unavailable"}
    </p>
  );
}
