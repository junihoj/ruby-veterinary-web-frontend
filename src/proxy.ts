import { NextResponse, type NextRequest } from "next/server";

import {
  buildCsp,
  getCspOrigins,
  isDynamicAuthenticatedPath,
} from "@/shared/config/security";

function normalizeCspHeader(value: string): string {
  return value.replace(/\s{2,}/g, " ").trim();
}

function applySecurityHeaders(headers: Headers, isProduction: boolean): void {
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("X-Frame-Options", "DENY");
  headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=()",
  );
  if (isProduction) {
    headers.set(
      "Strict-Transport-Security",
      "max-age=63072000; includeSubDomains",
    );
  }
}

/**
 * Two-tier CSP and security headers only. No authentication or authorization
 * decisions are made here; session guards live in BFF handlers and pages.
 *
 * - Static public routes: allowlisted origins + `script-src 'self' 'unsafe-inline'`
 *   so pre-rendered documents keep working without a per-request nonce.
 * - Dynamic authenticated routes: per-request nonce + `'strict-dynamic'`, with
 *   the nonce forwarded via request headers so Next.js stamps framework scripts.
 */
export function proxy(request: NextRequest): NextResponse {
  const isDev = process.env.NODE_ENV === "development";
  const isProduction = process.env.NODE_ENV === "production";
  const origins = getCspOrigins();
  const pathname = request.nextUrl.pathname;

  if (isDynamicAuthenticatedPath(pathname)) {
    const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
    const csp = normalizeCspHeader(
      buildCsp({ nonce, isDev, isProduction, origins }),
    );
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-nonce", nonce);
    requestHeaders.set("Content-Security-Policy", csp);

    const response = NextResponse.next({
      request: { headers: requestHeaders },
    });
    response.headers.set("Content-Security-Policy", csp);
    applySecurityHeaders(response.headers, isProduction);
    return response;
  }

  const csp = normalizeCspHeader(buildCsp({ isDev, isProduction, origins }));
  const response = NextResponse.next();
  response.headers.set("Content-Security-Policy", csp);
  applySecurityHeaders(response.headers, isProduction);
  return response;
}

export const config = {
  matcher: [
    {
      source: "/((?!api|_next/static|_next/image|favicon.ico).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
