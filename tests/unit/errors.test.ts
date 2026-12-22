import { describe, expect, it } from "vitest";

import {
  AppError,
  ERROR_CODES,
  isAppError,
  parseErrorEnvelope,
} from "@/shared/api/errors";

describe("AppError", () => {
  it("serializes the unified error shape", () => {
    const error = new AppError({
      code: ERROR_CODES.VALIDATION_FAILED,
      message: "Check fields",
      status: 422,
      details: [{ field: "email", issue: "Invalid" }],
      requestId: "req-123",
    });
    expect(error.toJSON()).toEqual({
      code: "VALIDATION_FAILED",
      message: "Check fields",
      details: [{ field: "email", issue: "Invalid" }],
      requestId: "req-123",
      status: 422,
    });
    expect(isAppError(error)).toBe(true);
    expect(isAppError(new Error("x"))).toBe(false);
  });

  it("attaches a request ID only when missing", () => {
    const error = AppError.validation([], "Bad input");
    expect(error.withRequestId("req-1").requestId).toBe("req-1");
    expect(error.withRequestId("req-1").withRequestId("req-2").requestId).toBe("req-1");
  });

  it("builds standard factories with the right status and codes", () => {
    expect(AppError.unauthenticated()).toMatchObject({
      status: 401,
      code: ERROR_CODES.UNAUTHENTICATED,
    });
    expect(AppError.forbidden()).toMatchObject({ status: 403, code: "FORBIDDEN" });
    expect(AppError.csrfRejected()).toMatchObject({
      status: 403,
      code: "CSRF_REJECTED",
    });
    expect(AppError.serviceUnavailable(undefined, undefined, "r", 5)).toMatchObject({
      status: 503,
      retryAfter: 5,
    });
  });
});

describe("parseErrorEnvelope", () => {
  it("preserves upstream codes, details, status and Retry-After metadata", () => {
    const error = parseErrorEnvelope(
      {
        error: {
          code: "RATE_LIMITED",
          message: "Too many attempts",
          details: { retryAfter: 30 },
        },
      },
      { status: 429, requestId: "req-9", retryAfter: 30 },
    );
    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({
      code: "RATE_LIMITED",
      message: "Too many attempts",
      status: 429,
      requestId: "req-9",
      retryAfter: 30,
      details: { retryAfter: 30 },
    });
  });

  it("falls back to an internal error for malformed payloads", () => {
    const error = parseErrorEnvelope("not-json", {
      status: 502,
      requestId: "req-2",
      fallbackCode: ERROR_CODES.UPSTREAM_UNAVAILABLE,
    });
    expect(error).toMatchObject({
      code: "UPSTREAM_UNAVAILABLE",
      status: 502,
      requestId: "req-2",
      message: "Something went wrong. Please try again.",
    });
  });

  it("defaults missing codes and statuses safely", () => {
    const error = parseErrorEnvelope({ error: {} });
    expect(error).toMatchObject({
      code: "INTERNAL_ERROR",
      status: 500,
      message: "Something went wrong. Please try again.",
    });
  });
});
