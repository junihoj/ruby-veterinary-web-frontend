import type { NextRequest } from "next/server";

import { resolveRequestId } from "@/shared/lib/request-id";

/**
 * Container healthcheck. Deliberately does not touch Redis or the Nest API:
 * liveness means this Next process can answer requests.
 */
export function GET(request: NextRequest): Response {
  const requestId = resolveRequestId(request.headers.get("x-request-id"));
  return new Response(
    JSON.stringify({ data: { status: "ok" }, meta: { requestId } }),
    {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Request-Id": requestId,
      },
    },
  );
}
