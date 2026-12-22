/**
 * Validate a same-origin relative redirect target. Never allow absolute URLs,
 * protocol-relative URLs, backslashes, or control characters.
 */
export function sanitizeReturnTo(
  value: string | null | undefined,
  fallback = "/account",
): string {
  if (!value) return fallback;
  const candidate = value.trim();
  if (!candidate.startsWith("/") || candidate.startsWith("//")) return fallback;
  if (candidate.includes("\\") || /[\u0000-\u001f\u007f]/.test(candidate)) {
    return fallback;
  }
  try {
    const base = "https://local.invalid";
    const parsed = new URL(candidate, base);
    if (parsed.origin !== base) return fallback;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

/** Build a login path with a validated same-origin return target. */
export function buildLoginHref(
  returnTo: string | null | undefined,
  fallback = "/account",
): string {
  const safe = sanitizeReturnTo(returnTo, fallback);
  return `/login?returnTo=${encodeURIComponent(safe)}`;
}

/** Build the staff login path with a validated same-origin return target. */
export function buildStaffLoginHref(
  returnTo: string | null | undefined,
  fallback = "/staff",
): string {
  const safe = sanitizeReturnTo(returnTo, fallback);
  return `/staff/login?returnTo=${encodeURIComponent(safe)}`;
}
