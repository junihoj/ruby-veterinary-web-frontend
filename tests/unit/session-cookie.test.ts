import { describe, expect, it } from "vitest";

import {
  buildClearSessionCookie,
  buildSessionCookie,
  getSessionCookieName,
  isSecureSessionCookie,
  readSessionCookieValue,
} from "@/shared/api/server/session-cookie";

describe("session cookies", () => {
  it("uses the __Host- cookie name and Secure flag only in production", () => {
    expect(getSessionCookieName("production")).toBe("__Host-rv_session");
    expect(getSessionCookieName("development")).toBe("rv_session");
    expect(getSessionCookieName("test")).toBe("rv_session");
    expect(isSecureSessionCookie("production")).toBe(true);
    expect(isSecureSessionCookie("development")).toBe(false);
  });

  it("builds a production cookie with hardened attributes", () => {
    const cookie = buildSessionCookie("opaque/value", {
      maxAgeSeconds: 2_592_000,
      nodeEnv: "production",
    });
    expect(cookie).toContain("__Host-rv_session=opaque%2Fvalue");
    expect(cookie).toContain("Path=/");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toContain("Secure");
    expect(cookie).toContain("Max-Age=2592000");
  });

  it("omits Secure in development while keeping HttpOnly and SameSite", () => {
    const cookie = buildSessionCookie("abc", {
      maxAgeSeconds: 60,
      nodeEnv: "development",
    });
    expect(cookie.startsWith("rv_session=abc;")).toBe(true);
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).not.toContain("Secure");
  });

  it("clears the cookie immediately with the same scope", () => {
    const production = buildClearSessionCookie("production");
    expect(production).toContain("__Host-rv_session=");
    expect(production).toContain("Max-Age=0");
    expect(production).toContain("Expires=Thu, 01 Jan 1970 00:00:00 GMT");
    expect(production).toContain("Path=/");
    expect(production).toContain("HttpOnly");
    expect(production).toContain("SameSite=Lax");
    expect(production).toContain("Secure");

    const dev = buildClearSessionCookie("development");
    expect(dev).toContain("rv_session=");
    expect(dev).not.toContain("Secure");
  });

  it("decodes percent-encoded cookie values and tolerates malformed ones", () => {
    expect(readSessionCookieValue("abc%2Fdef")).toBe("abc/def");
    expect(readSessionCookieValue("%E0%A4%A")).toBe("%E0%A4%A");
    expect(readSessionCookieValue(undefined)).toBeNull();
    expect(readSessionCookieValue("")).toBeNull();
  });
});
