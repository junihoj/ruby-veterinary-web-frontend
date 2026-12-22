import { describe, expect, it } from "vitest";

import { formatClinicDate } from "@/shared/lib/format-date";
import { formatBaselinePrice } from "@/shared/lib/format-money";

describe("formatBaselinePrice", () => {
  it("formats whole and fractional amounts and handles missing prices", () => {
    expect(formatBaselinePrice("45", "GBP")).toContain("45");
    expect(formatBaselinePrice("45.5", "NGN")).toContain("45.5");
    expect(formatBaselinePrice(null, "GBP")).toBe("Pricing on request");
    expect(formatBaselinePrice("12", null)).toBe("12");
  });
});

describe("formatClinicDate", () => {
  it("formats ISO dates in the clinic timezone and ignores invalid values", () => {
    expect(formatClinicDate("2026-03-14T12:00:00.000Z")).toBe("14 Mar 2026");
    expect(formatClinicDate(null)).toBe("");
    expect(formatClinicDate("not-a-date")).toBe("");
  });
});
