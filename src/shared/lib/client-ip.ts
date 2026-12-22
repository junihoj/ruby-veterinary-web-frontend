import "server-only";

import { isIP } from "node:net";

/**
 * Resolve the client IP to forward to the Nest API via `X-Forwarded-For`.
 *
 * We deliberately strip arbitrary client-supplied X-Forwarded-For chains and
 * use only the right-most entry added by the trusted edge/proxy in front of
 * the Next.js container. The API trusts one proxy hop (`trust proxy = 1`), so
 * forwarding a single validated address prevents both IP spoofing and the
 * frontend-container-IP throttling collapse described in the plan §4.4.
 */
export function resolveClientIp(
  headers: Pick<Headers, "get">,
  headerName = "x-forwarded-for",
): string | null {
  const raw = headers.get(headerName);
  if (!raw) return null;
  const entries = raw
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (entries.length === 0) return null;

  // Only the right-most entry is appended by the trusted proxy in front of
  // this container. Never fall back to a client-supplied left-hand value.
  const candidate = stripPort(entries[entries.length - 1]);
  return candidate && isIP(candidate) !== 0 ? candidate : null;
}

function stripPort(value: string): string {
  if (value.startsWith("[")) {
    // [IPv6]:port or [IPv6]
    const end = value.indexOf("]");
    if (end > 0) return value.slice(1, end);
    return value;
  }
  // IPv4:port (single colon)
  const firstColon = value.indexOf(":");
  const lastColon = value.lastIndexOf(":");
  if (firstColon > 0 && firstColon === lastColon) {
    return value.slice(0, firstColon);
  }
  return value;
}
