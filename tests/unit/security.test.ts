import { describe, expect, it } from "vitest";

import {
  buildCsp,
  getCspOrigins,
  getStorageOrigins,
  isAllowedStorageUrl,
  isDynamicAuthenticatedPath,
} from "@/shared/config/security";

const ORIGINS = {
  api: ["https://api.clinic.example.test"],
  websocket: ["wss://api.clinic.example.test"],
  storage: ["https://storage.clinic.example.test"],
  media: ["https://cdn.clinic.example.test"],
};

describe("buildCsp", () => {
  it("uses the static public tier with unsafe-inline scripts when no nonce is present", () => {
    const csp = buildCsp({
      isDev: false,
      isProduction: true,
      origins: ORIGINS,
    });
    expect(csp).toContain("script-src 'self' 'unsafe-inline'");
    expect(csp).not.toContain("strict-dynamic");
    expect(csp).not.toContain("nonce-");
    expect(csp).toContain("https://api.clinic.example.test");
    expect(csp).toContain("wss://api.clinic.example.test");
    expect(csp).toContain("https://storage.clinic.example.test");
    expect(csp).toContain("https://cdn.clinic.example.test");
    expect(csp).toMatch(
      /img-src[^;]*https:\/\/storage\.clinic\.example\.test/,
    );
    expect(csp).toMatch(
      /img-src[^;]*https:\/\/cdn\.clinic\.example\.test/,
    );
    expect(csp).toMatch(
      /connect-src[^;]*https:\/\/storage\.clinic\.example\.test/,
    );
    expect(csp).toMatch(
      /connect-src[^;]*https:\/\/cdn\.clinic\.example\.test/,
    );
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("upgrade-insecure-requests");
  });

  it("uses the dynamic nonce tier with strict-dynamic for authenticated routes", () => {
    const csp = buildCsp({
      nonce: "abc123",
      isDev: false,
      isProduction: true,
      origins: ORIGINS,
    });
    expect(csp).toContain(
      "script-src 'self' 'nonce-abc123' 'strict-dynamic'",
    );
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
    expect(csp).not.toContain("unsafe-eval");
  });

  it("allows eval and local websockets only in development", () => {
    const dev = buildCsp({
      nonce: "dev-nonce",
      isDev: true,
      isProduction: false,
      origins: ORIGINS,
    });
    expect(dev).toContain("'unsafe-eval'");
    expect(dev).toContain("connect-src 'self'");
    expect(dev).toContain("ws:");
    expect(dev).not.toContain("upgrade-insecure-requests");
  });

  it("normalizes configured origins and ignores invalid or missing values", () => {
    const origins = getCspOrigins({
      NEXT_PUBLIC_API_URL: "https://api.example.test/api/v1",
      STORAGE_PUBLIC_ORIGIN: "https://storage.example.test/path",
      MEDIA_PUBLIC_ORIGINS:
        "https://cdn1.example.test, https://cdn2.example.test, not-a-url",
      API_PUBLIC_ORIGIN: "https://public-api.example.test/",
    });
    expect(origins.api).toEqual(["https://public-api.example.test"]);
    expect(origins.websocket).toEqual(["wss://public-api.example.test"]);
    expect(origins.storage).toEqual(["https://storage.example.test"]);
    expect(origins.media).toEqual([
      "https://cdn1.example.test",
      "https://cdn2.example.test",
    ]);
  });
});

describe("isDynamicAuthenticatedPath", () => {
  it.each([
    "/account",
    "/account/pets",
    "/cart",
    "/checkout",
    "/checkout/return",
    "/intake/status",
    "/orders",
    "/orders/abc",
    "/staff",
    "/staff/alerts",
  ])("marks %s as dynamic", (path) => {
    expect(isDynamicAuthenticatedPath(path)).toBe(true);
  });

  it.each([
    "/",
    "/services",
    "/services/dental",
    "/blog",
    "/contact",
    "/login",
    "/register",
    "/staff/login",
    "/staff/login/help",
    "/store",
    "/appointments",
    "/intake",
  ])("leaves public %s on the static tier", (path) => {
    expect(isDynamicAuthenticatedPath(path)).toBe(false);
  });
});

describe("storage upload URL allowlist", () => {
  it("derives storage origins from the same env as CSP", () => {
    expect(
      getStorageOrigins({
        STORAGE_PUBLIC_ORIGIN: "https://storage.example.test/path",
      }),
    ).toEqual(["https://storage.example.test"]);
    expect(getStorageOrigins({})).toEqual([]);
  });

  it("allows only configured http(s) origins without credentials", () => {
    const origins = ["https://storage.example.test"];
    expect(
      isAllowedStorageUrl(
        "https://storage.example.test/bucket/uploads/history/abc?X-Amz-Signature=1",
        origins,
      ),
    ).toBe(true);
    expect(
      isAllowedStorageUrl("https://evil.example.test/bucket/abc", origins),
    ).toBe(false);
    expect(
      isAllowedStorageUrl(
        "https://user:pass@storage.example.test/bucket/abc",
        origins,
      ),
    ).toBe(false);
    expect(isAllowedStorageUrl("javascript:alert(1)", origins)).toBe(false);
    expect(
      isAllowedStorageUrl("http://storage.example.test/bucket", origins),
    ).toBe(false);
    expect(isAllowedStorageUrl("", origins)).toBe(false);
  });
});
