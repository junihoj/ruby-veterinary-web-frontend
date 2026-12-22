/**
 * One AppError shape across the BFF and client:
 * `{ code, message, details?, requestId, status }`.
 * Callers branch on `code`, never on `message`.
 */

export const ERROR_CODES = {
  VALIDATION_FAILED: "VALIDATION_FAILED",
  UNAUTHENTICATED: "UNAUTHENTICATED",
  SESSION_EXPIRED: "SESSION_EXPIRED",
  FORBIDDEN: "FORBIDDEN",
  CSRF_REJECTED: "CSRF_REJECTED",
  RATE_LIMITED: "RATE_LIMITED",
  UPSTREAM_UNAVAILABLE: "UPSTREAM_UNAVAILABLE",
  SESSION_STORE_UNAVAILABLE: "SESSION_STORE_UNAVAILABLE",
  SESSION_REFRESH_BUSY: "SESSION_REFRESH_BUSY",
  NOT_FOUND: "NOT_FOUND",
  INTERNAL_ERROR: "INTERNAL_ERROR",
} as const;

export interface AppErrorJson {
  code: string;
  message: string;
  details?: unknown;
  requestId: string;
  status: number;
}

export class AppError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: unknown;
  readonly requestId: string;
  readonly retryAfter?: number;

  constructor(input: {
    code: string;
    message: string;
    status: number;
    requestId?: string;
    details?: unknown;
    retryAfter?: number;
    cause?: unknown;
  }) {
    super(input.message, input.cause !== undefined ? { cause: input.cause } : undefined);
    this.name = "AppError";
    this.code = input.code;
    this.status = input.status;
    this.details = input.details;
    this.requestId = input.requestId ?? "";
    this.retryAfter = input.retryAfter;
  }

  withRequestId(requestId: string): AppError {
    if (this.requestId) return this;
    return new AppError({
      code: this.code,
      message: this.message,
      status: this.status,
      details: this.details,
      retryAfter: this.retryAfter,
      requestId,
    });
  }

  toJSON(requestId = this.requestId): AppErrorJson {
    return {
      code: this.code,
      message: this.message,
      ...(this.details !== undefined ? { details: this.details } : {}),
      requestId: requestId || this.requestId,
      status: this.status,
    };
  }

  static validation(
    details: unknown,
    message = "Please check the highlighted fields.",
    requestId = "",
  ): AppError {
    return new AppError({
      code: ERROR_CODES.VALIDATION_FAILED,
      message,
      status: 422,
      details,
      requestId,
    });
  }

  static unauthenticated(
    message = "Your session has ended. Please sign in again.",
    code: string = ERROR_CODES.UNAUTHENTICATED,
    requestId = "",
  ): AppError {
    return new AppError({
      code,
      message,
      status: 401,
      requestId,
    });
  }

  static forbidden(message = "You do not have permission to do that.", requestId = "") {
    return new AppError({
      code: ERROR_CODES.FORBIDDEN,
      message,
      status: 403,
      requestId,
    });
  }

  static csrfRejected(requestId = ""): AppError {
    return new AppError({
      code: ERROR_CODES.CSRF_REJECTED,
      message: "This request could not be verified. Refresh the page and try again.",
      status: 403,
      requestId,
    });
  }

  static serviceUnavailable(
    message = "This service is temporarily unavailable. Please call the clinic or try again shortly.",
    code: string = ERROR_CODES.UPSTREAM_UNAVAILABLE,
    requestId = "",
    retryAfter?: number,
  ): AppError {
    return new AppError({
      code,
      message,
      status: 503,
      requestId,
      retryAfter,
    });
  }
}

/** True when an error is a mapped 404 from the API/BFF. */
export function isNotFoundError(error: unknown): error is AppError {
  return error instanceof AppError && error.status === 404;
}

/** True when an error is an authentication/session failure (401). */
export function isSessionInvalidError(error: unknown): error is AppError {
  return error instanceof AppError && error.status === 401;
}

/** True when an error represents an upstream outage or retryable failure. */
export function isDegradedError(error: unknown): boolean {
  if (!(error instanceof AppError)) return false;
  return error.status >= 500 || error.code === ERROR_CODES.UPSTREAM_UNAVAILABLE;
}

export interface ErrorEnvelope {
  error: {
    code: string;
    message: string;
    details?: unknown;
    requestId: string;
  };
}

/**
 * Parse an untrusted error envelope (Nest API or BFF) into an AppError.
 * Falls back to a generic error when the payload does not match the contract.
 */
export function parseErrorEnvelope(
  payload: unknown,
  fallback: {
    status?: number;
    requestId?: string;
    retryAfter?: number;
    fallbackCode?: string;
  } = {},
): AppError {
  const envelope =
    payload !== null && typeof payload === "object" && "error" in payload
      ? (payload as { error?: unknown }).error
      : null;
  if (envelope && typeof envelope === "object") {
    const record = envelope as Record<string, unknown>;
    const code =
      typeof record.code === "string" && record.code.length > 0
        ? record.code
        : (fallback.fallbackCode ?? ERROR_CODES.INTERNAL_ERROR);
    const message =
      typeof record.message === "string" && record.message.length > 0
        ? record.message
        : "Something went wrong. Please try again.";
    const status =
      fallback.status && fallback.status >= 400
        ? fallback.status
        : code === ERROR_CODES.VALIDATION_FAILED
          ? 422
          : 500;
    return new AppError({
      code,
      message,
      status,
      details: record.details,
      requestId: fallback.requestId ?? "",
      retryAfter: fallback.retryAfter,
    });
  }

  return new AppError({
    code: fallback.fallbackCode ?? ERROR_CODES.INTERNAL_ERROR,
    message: "Something went wrong. Please try again.",
    status: fallback.status && fallback.status >= 400 ? fallback.status : 500,
    requestId: fallback.requestId ?? "",
    retryAfter: fallback.retryAfter,
  });
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}
