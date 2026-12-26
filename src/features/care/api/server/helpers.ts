import "server-only";

import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

/**
 * Preserve a sensible caller-supplied Idempotency-Key across retries; generate
 * a UUID when the header is missing or malformed.
 */
export function resolveIdempotencyKey(request: NextRequest): string {
  const incoming = request.headers.get("idempotency-key")?.trim();
  return incoming && incoming.length >= 8 && incoming.length <= 128
    ? incoming
    : randomUUID();
}
