import { describe, expect, it } from "vitest";

import { formatFileSize, safeHttpUrl } from "@/shared/lib/format";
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

describe("formatFileSize", () => {
  it("formats bytes, KB, MB and handles invalid sizes", () => {
    expect(formatFileSize(0)).toBe("0 B");
    expect(formatFileSize(1536)).toBe("1.5 KB");
    expect(formatFileSize(5 * 1024 * 1024)).toBe("5 MB");
    expect(formatFileSize(null)).toBe("Unknown size");
    expect(formatFileSize(-1)).toBe("Unknown size");
  });
});

describe("safeHttpUrl", () => {
  it("allows only absolute http/https URLs", () => {
    expect(safeHttpUrl("https://pay.example.test/checkout/abc")).toBe(
      "https://pay.example.test/checkout/abc",
    );
    expect(safeHttpUrl("http://localhost:8333/file?sig=1")).toBe(
      "http://localhost:8333/file?sig=1",
    );
    expect(safeHttpUrl("javascript:alert(1)")).toBeNull();
    expect(safeHttpUrl("data:text/html,hi")).toBeNull();
    expect(safeHttpUrl("/relative/path")).toBeNull();
    expect(safeHttpUrl("")).toBeNull();
    expect(safeHttpUrl(null)).toBeNull();
  });
});

describe("formatClinicDate", () => {
  it("formats ISO dates in the clinic timezone and ignores invalid values", () => {
    expect(formatClinicDate("2026-03-14T12:00:00.000Z")).toBe("14 Mar 2026");
    expect(formatClinicDate(null)).toBe("");
    expect(formatClinicDate("not-a-date")).toBe("");
  });
});
