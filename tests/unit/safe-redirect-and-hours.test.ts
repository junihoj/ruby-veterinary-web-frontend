import { describe, expect, it } from "vitest";

import {
  CLINIC_TIMEZONE,
  DEFAULT_CLINIC_HOURS,
} from "@/shared/config/clinic";
import { getClinicOpenStatus } from "@/shared/lib/clinic-hours";
import {
  buildLoginHref,
  buildStaffLoginHref,
  resolvePostLoginPath,
  sanitizeReturnTo,
} from "@/shared/lib/safe-redirect";

describe("sanitizeReturnTo", () => {
  it("accepts same-origin relative paths with query and hash", () => {
    expect(sanitizeReturnTo("/account/pets?tab=2#list")).toBe(
      "/account/pets?tab=2#list",
    );
  });

  it("rejects absolute, protocol-relative, backslash and control-character targets", () => {
    expect(sanitizeReturnTo("https://evil.example")).toBe("/account");
    expect(sanitizeReturnTo("//evil.example/path")).toBe("/account");
    expect(sanitizeReturnTo("/\\evil.example")).toBe("/account");
    expect(sanitizeReturnTo("/ok\nSet-Cookie: x")).toBe("/account");
    expect(sanitizeReturnTo("javascript:alert(1)")).toBe("/account");
    expect(sanitizeReturnTo(null)).toBe("/account");
    expect(sanitizeReturnTo("/elsewhere", "/staff")).toBe("/elsewhere");
  });

  it("builds encoded login hrefs with validated return targets", () => {
    expect(buildLoginHref("/account/pets?tab=1")).toBe(
      "/login?returnTo=%2Faccount%2Fpets%3Ftab%3D1",
    );
    expect(buildLoginHref("https://evil.example")).toBe(
      "/login?returnTo=%2Faccount",
    );
    expect(buildStaffLoginHref("//evil.example")).toBe(
      "/staff/login?returnTo=%2Fstaff",
    );
    expect(
      buildLoginHref("/account/pets", "/account", {
        reason: "session-expired",
      }),
    ).toBe("/login?returnTo=%2Faccount%2Fpets&reason=session-expired");
    expect(
      buildStaffLoginHref("/staff/alerts", "/staff", {
        reason: "session-expired",
      }),
    ).toBe(
      "/staff/login?returnTo=%2Fstaff%2Falerts&reason=session-expired",
    );
  });

  it("resolves post-login destinations for the account kind", () => {
    expect(resolvePostLoginPath("client", "/orders")).toBe("/orders");
    expect(resolvePostLoginPath("client", "/staff")).toBe("/account");
    expect(resolvePostLoginPath("client", "https://evil.example")).toBe(
      "/account",
    );
    expect(resolvePostLoginPath("staff", "/staff/alerts")).toBe("/staff/alerts");
    expect(resolvePostLoginPath("staff", "/account")).toBe("/staff");
    expect(resolvePostLoginPath("staff", null)).toBe("/staff");
  });
});

describe("getClinicOpenStatus", () => {
  function londonDate(iso: string): Date {
    return new Date(iso);
  }

  it("reports open and closing time during weekday hours", () => {
    const status = getClinicOpenStatus(
      londonDate("2026-12-21T10:00:00Z"),
      DEFAULT_CLINIC_HOURS,
      CLINIC_TIMEZONE,
    );
    expect(status).toEqual({ open: true, label: "Open now", detail: "closes 18:00" });
  });

  it("reports opening later today before opening time", () => {
    const status = getClinicOpenStatus(
      londonDate("2026-12-21T08:00:00Z"),
      DEFAULT_CLINIC_HOURS,
      CLINIC_TIMEZONE,
    );
    expect(status).toEqual({
      open: false,
      label: "Closed",
      detail: "opens 09:00 today",
    });
  });

  it("points to the next open day after weekend closure", () => {
    const saturdayEvening = getClinicOpenStatus(
      londonDate("2026-12-19T15:00:00Z"),
      DEFAULT_CLINIC_HOURS,
      CLINIC_TIMEZONE,
    );
    expect(saturdayEvening).toEqual({
      open: false,
      label: "Closed",
      detail: "opens 09:00 Mon",
    });
    const sunday = getClinicOpenStatus(
      londonDate("2026-12-20T12:00:00Z"),
      DEFAULT_CLINIC_HOURS,
      CLINIC_TIMEZONE,
    );
    expect(sunday).toEqual({
      open: false,
      label: "Closed",
      detail: "opens 09:00 tomorrow",
    });
  });
});
