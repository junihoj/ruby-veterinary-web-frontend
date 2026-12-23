import "server-only";

import { AppError, parseErrorEnvelope } from "@/shared/api/errors";
import { getServerEnv } from "@/shared/config/env.server";
import { resolveRequestId } from "@/shared/lib/request-id";

export interface UpstreamRequestOptions {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** Path relative to /api/v1 (must start with "/"). */
  path: string;
  body?: unknown;
  accessToken?: string;
  clientIp?: string | null;
  userAgent?: string | null;
  requestId?: string;
  /** Forwarded for endpoints that support idempotent retries. */
  idempotencyKey?: string;
  timeoutMs?: number;
}

export interface UpstreamEnvelope<T, TMeta = Record<string, unknown>> {
  data: T;
  meta?: TMeta;
}

export interface UpstreamPaginationMeta {
  limit: number;
  cursor: string | null;
  hasMore: boolean;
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
 * Server-only Nest API client helper. Forwards the validated client IP as a
 * single `X-Forwarded-For` value (never the browser-supplied chain) and the
 * request correlation ID.
 */
export async function upstreamRequest<T>(
  options: UpstreamRequestOptions,
): Promise<T> {
  const result = await upstreamRequestWithMeta<T>(options);
  return result.data;
}

/**
 * Like `upstreamRequest` but keeps the API envelope `meta` (e.g. cursor
 * pagination) for BFF routes that pass it through to browser callers.
 */
export async function upstreamRequestWithMeta<
  T,
  TMeta = Record<string, unknown>,
>(options: UpstreamRequestOptions): Promise<UpstreamEnvelope<T, TMeta>> {
  const env = getServerEnv();
  const requestId = resolveRequestId(options.requestId);
  const base = env.API_INTERNAL_URL.replace(/\/+$/, "");
  const path = options.path.startsWith("/") ? options.path : `/${options.path}`;
  const url = `${base}${path}`;

  const headers = new Headers();
  headers.set("Accept", "application/json");
  headers.set("X-Request-Id", requestId);
  if (options.userAgent) headers.set("User-Agent", options.userAgent);
  if (options.clientIp) headers.set("X-Forwarded-For", options.clientIp);
  if (options.idempotencyKey) {
    headers.set("Idempotency-Key", options.idempotencyKey);
  }
  if (options.accessToken) {
    headers.set("Authorization", `Bearer ${options.accessToken}`);
  }

  let body: string | undefined;
  if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: options.method,
      headers,
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(options.timeoutMs ?? env.UPSTREAM_TIMEOUT_MS),
    });
  } catch (cause) {
    throw new AppError({
      code: "UPSTREAM_UNAVAILABLE",
      message:
        "The clinic service is temporarily unavailable. Please call the clinic or try again shortly.",
      status: 503,
      requestId,
      retryAfter: 2,
      cause,
    });
  }

  const retryAfter = parseRetryAfter(response.headers.get("retry-after"));
  const upstreamRequestId = response.headers.get("x-request-id");

  if (response.status === 204) {
    if (!response.ok) {
      throw parseErrorEnvelope(
        { error: { code: "HTTP_ERROR", message: "The request failed." } },
        { status: response.status, requestId, retryAfter },
      );
    }
    return { data: undefined as T };
  }

  const text = await response.text();
  let payload: unknown;
  if (text.length > 0) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = undefined;
    }
  }

  if (!response.ok) {
    const error = parseErrorEnvelope(payload, {
      status: response.status,
      requestId,
      retryAfter,
    });
    throw error;
  }

  if (
    payload === null ||
    typeof payload !== "object" ||
    !("data" in payload)
  ) {
    throw new AppError({
      code: "UPSTREAM_INVALID_RESPONSE",
      message:
        "The clinic service returned an unexpected response. Please try again shortly.",
      status: 503,
      requestId: upstreamRequestId || requestId,
      retryAfter: 2,
    });
  }

  const envelope = payload as { data: T; meta?: TMeta };
  return {
    data: envelope.data,
    ...(envelope.meta !== undefined ? { meta: envelope.meta } : {}),
  };
}
