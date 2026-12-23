import { notifySessionExpired } from "@/shared/lib/session-events";

import { AppError, parseErrorEnvelope } from "./errors";

export interface ApiFetchOptions extends Omit<RequestInit, "body"> {
  /** JSON request body; serialized automatically. */
  json?: unknown;
  /** Raw request body (used for FormData or streaming uploads). */
  body?: BodyInit | null;
  /** Request ID generated or supplied for support-facing errors. */
  requestId?: string;
}

export interface ApiEnvelope<T> {
  data: T;
  meta?: {
    requestId?: string;
    timestamp?: string;
    [key: string]: unknown;
  };
}

export interface ApiEnvelopeResult<T, TMeta = ApiEnvelope<T>["meta"]> {
  data: T;
  meta?: TMeta;
}

function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.ceil(seconds);
  const date = Date.parse(value);
  if (!Number.isNaN(date)) {
    return Math.max(0, Math.ceil((date - Date.now()) / 1000));
  }
  return undefined;
}

/**
 * Browser-side caller for same-origin BFF route handlers (`/api/...`).
 * The browser never holds API tokens; cookies are same-origin only.
 */
export async function apiFetch<T>(
  path: string,
  options: ApiFetchOptions = {},
): Promise<T> {
  const envelope = await apiFetchEnvelope<T>(path, options);
  return envelope.data;
}

/** Like `apiFetch` but keeps the BFF envelope metadata (e.g. pagination). */
export async function apiFetchEnvelope<T, TMeta = ApiEnvelope<T>["meta"]>(
  path: string,
  options: ApiFetchOptions = {},
): Promise<ApiEnvelopeResult<T, TMeta>> {
  const { json, body, headers, requestId, ...init } = options;
  const mergedHeaders = new Headers(headers);
  mergedHeaders.set("Accept", "application/json");
  if (requestId) mergedHeaders.set("X-Request-Id", requestId);
  if (init.method && !["GET", "HEAD"].includes(init.method.toUpperCase())) {
    // Ask fetch metadata tooling to keep the request same-origin; the BFF
    // additionally validates Origin/Sec-Fetch-Site.
    mergedHeaders.set("X-RV-Bff", "1");
  }

  let requestBody = body;
  if (json !== undefined) {
    mergedHeaders.set("Content-Type", "application/json");
    requestBody = JSON.stringify(json);
  }

  const requestUrl =
    path.startsWith("/") && typeof window !== "undefined"
      ? new URL(path, window.location.origin).toString()
      : path;

  let response: Response;
  try {
    response = await fetch(requestUrl, {
      ...init,
      body: requestBody,
      headers: mergedHeaders,
      credentials: "same-origin",
    });
  } catch (cause) {
    throw new AppError({
      code: "NETWORK_ERROR",
      message: "We could not reach the clinic service. Check your connection and try again.",
      status: 503,
      cause,
    });
  }

  const responseRequestId =
    response.headers.get("x-request-id") ?? undefined;
  const retryAfter = parseRetryAfter(response.headers.get("retry-after"));

  if (response.status === 204) {
    if (!response.ok) {
      throw parseErrorEnvelope(
        { error: { code: "HTTP_ERROR", message: "Request failed." } },
        { status: response.status, requestId: responseRequestId, retryAfter },
      );
    }
    return {
      data: undefined as T,
      meta: { requestId: responseRequestId } as TMeta,
    };
  }

  const contentType = response.headers.get("content-type") ?? "";
  const isJson = contentType.includes("application/json");
  let payload: unknown = undefined;
  if (isJson) {
    try {
      payload = await response.json();
    } catch {
      payload = undefined;
    }
  }

  if (!response.ok) {
    const error = parseErrorEnvelope(payload, {
      status: response.status,
      requestId: responseRequestId,
      retryAfter,
    });
    // Protected BFF calls return 401 when the opaque session is gone, expired
    // or revoked. Guest-facing actions return UNAUTHENTICATED so callers can
    // redirect to login without a misleading "session ended" notice.
    if (
      response.status === 401 &&
      error.code === "SESSION_EXPIRED" &&
      typeof window !== "undefined"
    ) {
      notifySessionExpired();
    }
    throw error;
  }

  if (payload !== null && typeof payload === "object" && "data" in payload) {
    return payload as ApiEnvelopeResult<T, TMeta>;
  }
  return { data: payload as T, meta: { requestId: responseRequestId } as TMeta };
}
