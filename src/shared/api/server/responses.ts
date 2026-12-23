import "server-only";

export interface JsonResponseOptions {
  status?: number;
  headers?: HeadersInit;
  /** Extra envelope meta merged alongside the request ID (e.g. pagination). */
  meta?: Record<string, unknown>;
}

/** BFF success envelope `{ data, meta: { requestId } }` with no-store. */
export function jsonResponse<T>(
  requestId: string,
  data: T,
  options: JsonResponseOptions = {},
): Response {
  const headers = new Headers(options.headers);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  headers.set("X-Request-Id", requestId);
  return new Response(
    JSON.stringify({ data, meta: { ...options.meta, requestId } }),
    { status: options.status ?? 200, headers },
  );
}

export function noContentResponse(
  requestId: string,
  options: Pick<JsonResponseOptions, "headers"> = {},
): Response {
  const headers = new Headers(options.headers);
  headers.set("Cache-Control", "no-store");
  headers.set("X-Request-Id", requestId);
  return new Response(null, { status: 204, headers });
}
