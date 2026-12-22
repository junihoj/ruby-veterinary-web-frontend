/** Format a baseline price string + ISO currency for public cards. */
export function formatBaselinePrice(
  amount: string | null | undefined,
  currency: string | null | undefined,
): string {
  if (amount === null || amount === undefined || amount.trim() === "") {
    return "Pricing on request";
  }
  const numeric = Number(amount);
  if (!Number.isFinite(numeric)) return amount;
  const code = currency?.trim().toUpperCase();
  if (!code) return amount;
  try {
    return new Intl.NumberFormat("en-GB", {
      style: "currency",
      currency: code,
      maximumFractionDigits: numeric % 1 === 0 ? 0 : 2,
    }).format(numeric);
  } catch {
    return `${code} ${numeric.toFixed(2)}`;
  }
}
