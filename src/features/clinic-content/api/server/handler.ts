import "server-only";

import type { NextRequest } from "next/server";

import { AppError, ERROR_CODES } from "@/shared/api/errors";
import { resolveRequestId } from "@/shared/lib/request-id";

import { fetchDocumentDownload } from "./upstream";

/**
 * GET /api/documents/[id]/download — resolve the short-lived storage URL
 * server-side and redirect the browser straight to storage. The browser never
 * needs an API token; JSON/presigning stays on the BFF.
 */
export async function documentDownloadHandler(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  const requestId = resolveRequestId(request.headers.get("x-request-id"));
  const { id } = await context.params;
  try {
    if (!id || id.length > 200) {
      throw new AppError({
        code: "NOT_FOUND",
        message: "Document not found.",
        status: 404,
        requestId,
      });
    }
    const download = await fetchDocumentDownload(id);
    return new Response(null, {
      status: 302,
      headers: {
        Location: download.downloadUrl,
        "Cache-Control": "no-store",
        "X-Request-Id": requestId,
      },
    });
  } catch (error) {
    const appError =
      error instanceof AppError
        ? error.withRequestId(requestId)
        : new AppError({
            code: ERROR_CODES.INTERNAL_ERROR,
            message: "We could not download that document. Please try again.",
            status: 500,
            requestId,
          });
    return new Response(
      JSON.stringify({
        error: {
          code: appError.code,
          message: appError.message,
          requestId,
        },
      }),
      {
        status: appError.status,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
          "X-Request-Id": requestId,
        },
      },
    );
  }
}
