import "server-only";

export const PROD_SESSION_COOKIE_NAME = "__Host-rv_session";
export const DEV_SESSION_COOKIE_NAME = "rv_session";

export function getSessionCookieName(
  nodeEnv: string | undefined = process.env.NODE_ENV,
): string {
  return nodeEnv === "production"
    ? PROD_SESSION_COOKIE_NAME
    : DEV_SESSION_COOKIE_NAME;
}

export function isSecureSessionCookie(
  nodeEnv: string | undefined = process.env.NODE_ENV,
): boolean {
  return nodeEnv === "production";
}

export interface SessionCookieOptions {
  maxAgeSeconds: number;
  nodeEnv?: string;
}

/** HttpOnly; Secure (production); SameSite=Lax; Path=/. */
export function buildSessionCookie(
  sessionId: string,
  options: SessionCookieOptions,
): string {
  const env = options.nodeEnv ?? process.env.NODE_ENV;
  const name = getSessionCookieName(env);
  const parts = [
    `${name}=${encodeURIComponent(sessionId)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${Math.max(0, Math.floor(options.maxAgeSeconds))}`,
  ];
  if (isSecureSessionCookie(env)) parts.push("Secure");
  return parts.join("; ");
}

export function buildClearSessionCookie(
  nodeEnv: string | undefined = process.env.NODE_ENV,
): string {
  const name = getSessionCookieName(nodeEnv);
  const parts = [
    `${name}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0",
    "Expires=Thu, 01 Jan 1970 00:00:00 GMT",
  ];
  if (isSecureSessionCookie(nodeEnv)) parts.push("Secure");
  return parts.join("; ");
}

export function readSessionCookieValue(value: string | undefined | null): string | null {
  if (!value) return null;
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
