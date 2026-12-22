import { describe, expect, it } from "vitest";

import { resolveClientIp } from "@/shared/lib/client-ip";
import { isValidRequestId, resolveRequestId } from "@/shared/lib/request-id";

function headers(values: Record<string, string>) {
  return new Headers(values);
}

describe("resolveRequestId", () => {
  it("propagates well-formed incoming IDs", () => {
    expect(resolveRequestId("req_1234-abcd")).toBe("req_1234-abcd");
    expect(isValidRequestId("req_1234-abcd")).toBe(true);
  });

  it("replaces missing or malformed IDs with a UUID", () => {
    const generated = resolveRequestId(null);
    expect(generated).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
    expect(resolveRequestId("short")).not.toBe("short");
    expect(resolveRequestId("bad value with spaces")).not.toBe(
      "bad value with spaces",
    );
    expect(resolveRequestId("a".repeat(129))).not.toBe("a".repeat(129));
  });
});

describe("resolveClientIp", () => {
  it("returns the right-most validated address added by the trusted proxy", () => {
    expect(
      resolveClientIp(
        headers({ "x-forwarded-for": "198.51.100.7, 203.0.113.9" }),
      ),
    ).toBe("203.0.113.9");
    expect(
      resolveClientIp(headers({ "x-forwarded-for": "203.0.113.9, 10.0.0.5:443" })),
    ).toBe("10.0.0.5");
    expect(
      resolveClientIp(
        headers({ "x-forwarded-for": "203.0.113.9, [2001:db8::1]:8443" }),
      ),
    ).toBe("2001:db8::1");
  });

  it("ignores spoofed left-hand values and never falls back when the rightmost entry is invalid", () => {
    expect(
      resolveClientIp(
        headers({ "x-forwarded-for": "203.0.113.9, not-an-ip" }),
      ),
    ).toBeNull();
    expect(resolveClientIp(headers({ "x-forwarded-for": "spoofed" }))).toBeNull();
    expect(resolveClientIp(headers({}))).toBeNull();
  });

  it("supports a configurable trusted header", () => {
    expect(
      resolveClientIp(
        headers({ "x-real-ip": "203.0.113.20", "x-forwarded-for": "1.2.3.4" }),
        "x-real-ip",
      ),
    ).toBe("203.0.113.20");
  });
});
