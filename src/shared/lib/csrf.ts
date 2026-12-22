import "server-only";

import { AppError } from "@/shared/api/errors";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS", "TRACE"]);

export interface CsrfRequest {
  method: string;
  headers: Pick<Headers, "get">;
}

export interface CsrfOptions {
  /** Same-origin allowlist (APP_ORIGIN plus any configured aliases). */
  allowedOrigins: readonly string[];
}

function normalizeOrigin(value: string): string | null {
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

/**
 * `SameSite=Lax` plus Origin / Sec-Fetch-Site validation for every unsafe BFF
 * method. Rejects when neither signal is present so non-browser CSRF-style
 * POSTs cannot rely on a missing header.
 */
export function validateCsrf(
  request: CsrfRequest,
  options: CsrfOptions,
): void {
  const method = request.method.toUpperCase();
  if (SAFE_METHODS.has(method)) return;

  const allowed = new Set(
    options.allowedOrigins
      .map(normalizeOrigin)
      .filter((origin): origin is string => origin !== null),
  );
  if (allowed.size === 0) {
    throw AppError.csrfRejected();
  }

  const originHeader = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");

  if (originHeader) {
    const origin = normalizeOrigin(originHeader);
    if (!origin || !allowed.has(origin)) {
      throw AppError.csrfRejected();
    }
  }

  if (fetchSite) {
    const normalized = fetchSite.toLowerCase();
    if (normalized === "cross-site") {
      throw AppError.csrfRejected();
    }
    if (normalized !== "same-origin" && normalized !== "none") {
      // `same-site` is only acceptable if the Origin allowlist accepted it.
      if (!originHeader) throw AppError.csrfRejected();
    }
  }

  if (!originHeader && !fetchSite) {
    throw AppError.csrfRejected();
  }
}
