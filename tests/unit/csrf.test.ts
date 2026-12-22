import { describe, expect, it } from "vitest";

import { validateCsrf } from "@/shared/lib/csrf";

const OPTIONS = { allowedOrigins: ["https://clinic.example.test"] };

function request(method: string, headers: Record<string, string> = {}) {
  return { method, headers: new Headers(headers) };
}

describe("validateCsrf", () => {
  it("ignores safe methods", () => {
    expect(() => validateCsrf(request("GET"), OPTIONS)).not.toThrow();
    expect(() => validateCsrf(request("HEAD"), OPTIONS)).not.toThrow();
    expect(() => validateCsrf(request("OPTIONS"), OPTIONS)).not.toThrow();
  });

  it("rejects unsafe methods without Origin or Sec-Fetch-Site", () => {
    expect(() => validateCsrf(request("POST"), OPTIONS)).toThrow(
      /could not be verified/,
    );
    try {
      validateCsrf(request("DELETE"), OPTIONS);
    } catch (error) {
      expect(error).toMatchObject({ status: 403, code: "CSRF_REJECTED" });
    }
  });

  it("accepts a matching Origin with same-origin fetch metadata", () => {
    expect(() =>
      validateCsrf(
        request("POST", {
          origin: "https://clinic.example.test",
          "sec-fetch-site": "same-origin",
        }),
        OPTIONS,
      ),
    ).not.toThrow();
  });

  it("accepts sec-fetch-site none for direct navigations", () => {
    expect(() =>
      validateCsrf(request("POST", { "sec-fetch-site": "none" }), OPTIONS),
    ).not.toThrow();
  });

  it("rejects cross-origin Origins, including subdomain tricks", () => {
    expect(() =>
      validateCsrf(
        request("POST", {
          origin: "https://evil.example.test",
          "sec-fetch-site": "same-origin",
        }),
        OPTIONS,
      ),
    ).toThrow(/could not be verified/);
    expect(() =>
      validateCsrf(
        request("POST", { origin: "not a url" }),
        OPTIONS,
      ),
    ).toThrow(/could not be verified/);
  });

  it("rejects cross-site fetch metadata even when Origin is allowlisted", () => {
    expect(() =>
      validateCsrf(
        request("POST", {
          origin: "https://clinic.example.test",
          "sec-fetch-site": "cross-site",
        }),
        OPTIONS,
      ),
    ).toThrow(/could not be verified/);
  });

  it("requires an allowlisted Origin for same-site requests", () => {
    expect(() =>
      validateCsrf(request("POST", { "sec-fetch-site": "same-site" }), OPTIONS),
    ).toThrow(/could not be verified/);
    expect(() =>
      validateCsrf(
        request("POST", {
          origin: "https://clinic.example.test",
          "sec-fetch-site": "same-site",
        }),
        OPTIONS,
      ),
    ).not.toThrow();
  });

  it("rejects everything when no origins are configured", () => {
    expect(() =>
      validateCsrf(
        request("POST", {
          origin: "https://clinic.example.test",
          "sec-fetch-site": "same-origin",
        }),
        { allowedOrigins: [] },
      ),
    ).toThrow(/could not be verified/);
  });
});
