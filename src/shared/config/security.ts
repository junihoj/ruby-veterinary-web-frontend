/**
 * CSP and origin configuration shared by proxy.ts and tests. Reads only
 * public/allowlist origins; no secrets.
 */

export interface CspOrigins {
  api: string[];
  websocket: string[];
  storage: string[];
  media: string[];
}

function normalizeOrigin(value: string | undefined | null): string | null {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

function splitList(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function toWebSocketOrigin(httpOrigin: string): string {
  try {
    const url = new URL(httpOrigin);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    return url.origin;
  } catch {
    return httpOrigin;
  }
}

export function getCspOrigins(
  env: Record<string, string | undefined> = process.env,
): CspOrigins {
  const apiUrlOrigin = normalizeOrigin(env.NEXT_PUBLIC_API_URL);
  const apiOrigins = [
    normalizeOrigin(env.API_PUBLIC_ORIGIN) ?? apiUrlOrigin,
  ].filter((origin): origin is string => Boolean(origin));

  const storage = splitList(
    env.STORAGE_PUBLIC_ORIGIN ?? env.NEXT_PUBLIC_STORAGE_ORIGIN,
  )
    .map(normalizeOrigin)
    .filter((origin): origin is string => Boolean(origin));

  const media = splitList(env.MEDIA_PUBLIC_ORIGINS)
    .map(normalizeOrigin)
    .filter((origin): origin is string => Boolean(origin));

  return {
    api: [...new Set(apiOrigins)],
    websocket: [...new Set(apiOrigins.map(toWebSocketOrigin))],
    storage: [...new Set(storage)],
    media: [...new Set(media)],
  };
}

export interface CspOptions {
  nonce?: string;
  isDev?: boolean;
  isProduction?: boolean;
  origins?: CspOrigins;
}

export function buildCsp({
  nonce,
  isDev = process.env.NODE_ENV === "development",
  isProduction = process.env.NODE_ENV === "production",
  origins = getCspOrigins(),
}: CspOptions = {}): string {
  const connectOrigins = [
    ...origins.api,
    ...origins.websocket,
    ...origins.storage,
    ...origins.media,
    ...(isDev ? ["ws:", "wss:"] : []),
  ];
  const imageOrigins = [...origins.api, ...origins.storage, ...origins.media];
  const mediaOrigins = [...origins.api, ...origins.storage, ...origins.media];

  const scriptSrc = nonce
    ? `'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`
    : `'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`;

  const directives = [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' blob: data: ${imageOrigins.join(" ")}`.trim(),
    "font-src 'self' data:",
    `connect-src 'self' ${connectOrigins.join(" ")}`.trim(),
    `media-src 'self' blob: ${mediaOrigins.join(" ")}`.trim(),
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isProduction ? ["upgrade-insecure-requests"] : []),
  ];
  return directives.join("; ");
}

/** Paths that render dynamically behind a session guard and use nonce CSP. */
export function isDynamicAuthenticatedPath(pathname: string): boolean {
  if (pathname === "/staff/login" || pathname.startsWith("/staff/login/")) {
    return false;
  }
  return (
    pathname === "/account" ||
    pathname.startsWith("/account/") ||
    pathname === "/cart" ||
    pathname.startsWith("/cart/") ||
    pathname === "/checkout" ||
    pathname.startsWith("/checkout/") ||
    pathname === "/orders" ||
    pathname.startsWith("/orders/") ||
    pathname === "/intake/status" ||
    pathname.startsWith("/intake/status/") ||
    pathname === "/staff" ||
    pathname.startsWith("/staff/")
  );
}

/** Configured browser-visible object-storage origins for presigned uploads. */
export function getStorageOrigins(
  env: Record<string, string | undefined> = process.env,
): string[] {
  return getCspOrigins(env).storage;
}

/**
 * True only for an absolute http(s) URL whose origin is in the configured
 * storage allowlist (and which carries no embedded credentials). Used before
 * the browser uploads to a presigned URL.
 */
export function isAllowedStorageUrl(
  value: string | null | undefined,
  allowedOrigins: readonly string[] = getStorageOrigins(),
): boolean {
  if (!value) return false;
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return false;
    }
    if (parsed.username || parsed.password) return false;
    return allowedOrigins.includes(parsed.origin);
  } catch {
    return false;
  }
}
