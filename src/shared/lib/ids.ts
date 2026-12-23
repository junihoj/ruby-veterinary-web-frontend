/**
 * API `GET /pets` returns `pet_<uuid>` ids while some resources (subscriptions,
 * carts, orders) store bare UUIDs. Normalize both to the lowercase UUID.
 */
export function normalizePetId(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const withoutPrefix = trimmed.startsWith("pet_")
    ? trimmed.slice("pet_".length)
    : trimmed;
  return withoutPrefix.toLowerCase();
}

/** True when two pet identifiers refer to the same pet regardless of prefix. */
export function samePetId(
  left: string | null | undefined,
  right: string | null | undefined,
): boolean {
  const normalizedLeft = normalizePetId(left);
  const normalizedRight = normalizePetId(right);
  return Boolean(normalizedLeft) && normalizedLeft === normalizedRight;
}
