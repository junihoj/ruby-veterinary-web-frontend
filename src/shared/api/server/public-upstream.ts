import "server-only";

import { AppError, ERROR_CODES, parseErrorEnvelope } from "@/shared/api/errors";
import { getServerEnv } from "@/shared/config/env.server";
import { resolveRequestId } from "@/shared/lib/request-id";

export interface PublicPaginationMeta {
  limit: number;
  cursor: string | null;
  hasMore: boolean;
}

export interface PublicResponseMeta {
  requestId?: string;
  timestamp?: string;
  pagination?: PublicPaginationMeta;
  [key: string]: unknown;
}

export interface PublicUpstreamOptions {
  /** Path relative to /api/v1 (must start with "/"). */
  path: string;
  query?: Record<string, string | number | boolean | undefined>;
  /** Seconds for Next ISR data cache. Defaults to 60, matching API cache headers. */
  revalidate?: number;
  timeoutMs?: number;
  requestId?: string;
}

export interface PublicUpstreamResult<T, TMeta = PublicResponseMeta> {
  data: T;
  meta?: TMeta;
}

export type PublicRedirectResult<T, TMeta = PublicResponseMeta> =
  | { kind: "data"; data: T; meta?: TMeta; canonicalSlug?: never }
  | { kind: "redirect"; canonicalSlug: string; data?: never; meta?: never };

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

function buildUrl(
  baseUrl: string,
  path: string,
  query?: PublicUpstreamOptions["query"],
): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${baseUrl}${normalizedPath}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

async function fetchPublic(
  options: PublicUpstreamOptions,
  redirect: RequestRedirect,
): Promise<{ response: Response; requestId: string; env: ReturnType<typeof getServerEnv> }> {
  const env = getServerEnv();
  const requestId = resolveRequestId(options.requestId);
  const base = env.API_INTERNAL_URL.replace(/\/+$/, "");
  const url = buildUrl(base, options.path, options.query);

  const headers = new Headers();
  headers.set("Accept", "application/json");
  headers.set("X-Request-Id", requestId);

  let response: Response;
  try {
    response = await fetch(url, {
      method: "GET",
      headers,
      redirect,
      next: { revalidate: options.revalidate ?? 60 },
      signal: AbortSignal.timeout(options.timeoutMs ?? env.UPSTREAM_TIMEOUT_MS),
    });
  } catch (cause) {
    throw new AppError({
      code: ERROR_CODES.UPSTREAM_UNAVAILABLE,
      message:
        "The clinic service is temporarily unavailable. Please call the clinic or try again shortly.",
      status: 503,
      requestId,
      retryAfter: 2,
      cause,
    });
  }

  return { response, requestId, env };
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function assertSuccess<T, TMeta>(
  response: Response,
  payload: unknown,
  requestId: string,
): PublicUpstreamResult<T, TMeta> {
  const retryAfter = parseRetryAfter(response.headers.get("retry-after"));
  const upstreamRequestId = response.headers.get("x-request-id");

  if (!response.ok) {
    throw parseErrorEnvelope(payload, {
      status: response.status,
      requestId,
      retryAfter,
    });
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

  const envelope = payload as {
    data: T;
    meta?: TMeta;
  };
  return { data: envelope.data, ...(envelope.meta ? { meta: envelope.meta } : {}) };
}

/** Public, cookie-free Nest GET with ISR caching and shared error mapping. */
export async function publicUpstreamRequest<
  T,
  TMeta = PublicResponseMeta,
>(
  options: PublicUpstreamOptions,
): Promise<PublicUpstreamResult<T, TMeta>> {
  const { response, requestId } = await fetchPublic(options, "follow");
  const payload = await readJson(response);
  return assertSuccess<T, TMeta>(response, payload, requestId);
}

/**
 * Article detail fetch that preserves the API's historical-slug `301` instead
 * of following it, so the page can redirect to the canonical frontend URL.
 */
export async function publicUpstreamRequestWithRedirect<
  T,
  TMeta = PublicResponseMeta,
>(
  options: PublicUpstreamOptions,
): Promise<PublicRedirectResult<T, TMeta>> {
  const { response, requestId } = await fetchPublic(options, "manual");
  const payload = await readJson(response);

  if (
    response.status === 301 ||
    response.status === 302 ||
    response.status === 303 ||
    response.status === 307 ||
    response.status === 308
  ) {
    const body = payload as { canonicalSlug?: unknown } | undefined;
    let canonicalSlug =
      typeof body?.canonicalSlug === "string"
        ? body.canonicalSlug
        : undefined;
    if (!canonicalSlug) {
      const location = response.headers.get("location");
      if (location) {
        const pathname = new URL(location, "http://local.invalid").pathname;
        const segment = pathname.split("/").filter(Boolean).pop();
        canonicalSlug = segment ? decodeURIComponent(segment) : undefined;
      }
    }
    if (canonicalSlug) {
      return { kind: "redirect", canonicalSlug };
    }
    throw new AppError({
      code: "UPSTREAM_INVALID_RESPONSE",
      message:
        "The clinic service returned an unexpected redirect. Please try again shortly.",
      status: 503,
      requestId,
      retryAfter: 2,
    });
  }

  const result = assertSuccess<T, TMeta>(response, payload, requestId);
  return { kind: "data", ...result };
}
