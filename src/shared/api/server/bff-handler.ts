import "server-only";

import type { NextRequest } from "next/server";
import type { ZodType } from "zod";

import { AppError, ERROR_CODES, type ErrorEnvelope } from "@/shared/api/errors";
import { getServerEnv } from "@/shared/config/env.server";
import { resolveClientIp } from "@/shared/lib/client-ip";
import { validateCsrf } from "@/shared/lib/csrf";
import { resolveRequestId } from "@/shared/lib/request-id";
import { requireClient, requireSession, requireStaff } from "./guards";
import type { AuthSessionContext } from "./session-service";
import { getSessionService } from "./session-service-instance";
import {
  buildClearSessionCookie,
  getSessionCookieName,
  readSessionCookieValue,
} from "./session-cookie";
import { jsonResponse, noContentResponse } from "./responses";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export type BffAuthMode = "public" | "optional" | "session" | "client" | "staff";

export interface BffRouteContext {
  params?: Promise<Record<string, string>> | Record<string, string>;
}

export interface BffContext<TBody> {
  request: NextRequest;
  requestId: string;
  clientIp: string | null;
  userAgent: string | null;
  params: Record<string, string>;
  sessionId: string | null;
  session: AuthSessionContext | null;
  sessionInvalid: boolean;
  body: TBody;
}

export interface BffHandlerOptions<TBody> {
  auth?: BffAuthMode;
  permission?: string;
  /** Defaults to true for unsafe HTTP methods. */
  csrf?: boolean;
  schema?: ZodType<TBody>;
  /** Passed to SessionService.getSession (explicit refresh endpoint). */
  forceRefresh?: boolean;
  successStatus?: number;
}

type BffHandlerFn<TBody> = (
  context: BffContext<TBody>,
) => Promise<Response | unknown>;

export type BffRouteHandler = (
  request: NextRequest,
  context?: BffRouteContext,
) => Promise<Response>;

function finalizeResponse(response: Response, requestId: string): Response {
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "no-store");
  if (!headers.has("X-Request-Id")) headers.set("X-Request-Id", requestId);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function errorResponse(error: unknown, requestId: string): Response {
  let appError: AppError;
  if (error instanceof AppError) {
    appError = error.withRequestId(requestId);
  } else {
    console.error(`[bff] unhandled error (requestId=${requestId})`, error);
    appError = new AppError({
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Something went wrong. Please try again.",
      status: 500,
      requestId,
    });
  }

  const envelope: ErrorEnvelope = {
    error: {
      code: appError.code,
      message: appError.message,
      ...(appError.details !== undefined ? { details: appError.details } : {}),
      requestId,
    },
  };
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Request-Id": requestId,
  });
  if (appError.retryAfter !== undefined) {
    headers.set("Retry-After", String(appError.retryAfter));
  }
  if (appError.status === 401) {
    headers.append("Set-Cookie", buildClearSessionCookie());
  }
  return new Response(JSON.stringify(envelope), {
    status: appError.status,
    headers,
  });
}

function validationDetails(
  error: { issues: Array<{ path: PropertyKey[]; message: string }> },
) {
  return error.issues.map((issue) => ({
    field: issue.path.map(String).join("."),
    issue: issue.message,
  }));
}

async function resolveParams(
  context?: BffRouteContext,
): Promise<Record<string, string>> {
  if (!context?.params) return {};
  const resolved = await context.params;
  return resolved ?? {};
}

/**
 * Wrap a BFF route handler with the shared pipeline:
 * request ID → params → CSRF → Zod body validation → session resolution/guard
 * → handler → no-store response.
 */
export function createBffHandler<TBody = undefined>(
  options: BffHandlerOptions<TBody>,
  handler: BffHandlerFn<TBody>,
): BffRouteHandler {
  return async function handleBff(
    request: NextRequest,
    routeContext?: BffRouteContext,
  ): Promise<Response> {
    const requestId = resolveRequestId(request.headers.get("x-request-id"));
    const authMode = options.auth ?? "public";
    let sessionId: string | null = null;

    try {
      const env = getServerEnv();
      const params = await resolveParams(routeContext);
      const method = request.method.toUpperCase();

      if (!SAFE_METHODS.has(method) && options.csrf !== false) {
        validateCsrf(request, { allowedOrigins: env.allowedOrigins });
      }

      let body: unknown = undefined;
      if (options.schema) {
        let raw: unknown;
        try {
          raw = await request.json();
        } catch {
          throw AppError.validation(
            [{ field: "", issue: "Request body must be valid JSON." }],
            "Request body must be valid JSON.",
            requestId,
          );
        }
        const parsed = options.schema.safeParse(raw);
        if (!parsed.success) {
          throw AppError.validation(
            validationDetails(parsed.error),
            "Please check the highlighted fields.",
            requestId,
          );
        }
        body = parsed.data;
      }

      const cookieName = getSessionCookieName(env.NODE_ENV);
      sessionId = readSessionCookieValue(
        request.cookies.get(cookieName)?.value,
      );
      const clientIp = resolveClientIp(
        request.headers,
        env.TRUSTED_CLIENT_IP_HEADER,
      );
      const userAgent = request.headers.get("user-agent");

      let session: AuthSessionContext | null = null;
      let sessionInvalid = false;

      if (sessionId && authMode !== "public") {
        try {
          const record = await getSessionService().getSession(
            sessionId,
            { requestId, clientIp, userAgent },
            { forceRefresh: options.forceRefresh },
          );
          if (record) {
            session = { sessionId, session: record };
          } else {
            sessionInvalid = true;
          }
        } catch (error) {
          if (error instanceof AppError && error.status === 401) {
            sessionInvalid = true;
          } else {
            throw error;
          }
        }
      }

      if (
        authMode === "session" ||
        authMode === "client" ||
        authMode === "staff"
      ) {
        if (!session) {
          throw sessionId && sessionInvalid
            ? AppError.unauthenticated(
                "Your session has ended. Please sign in again.",
                ERROR_CODES.SESSION_EXPIRED,
                requestId,
              )
            : AppError.unauthenticated(
                "Please sign in to continue.",
                ERROR_CODES.UNAUTHENTICATED,
                requestId,
              );
        }
        if (authMode === "client") {
          requireClient(session, requestId);
        } else if (authMode === "staff") {
          requireStaff(session, options.permission, requestId);
        } else {
          requireSession(session, requestId);
        }
      }

      const result = await handler({
        request,
        requestId,
        clientIp,
        userAgent,
        params,
        sessionId,
        session,
        sessionInvalid,
        body: body as TBody,
      });

      let response: Response;
      if (result instanceof Response) {
        response = result;
      } else if (result === undefined || result === null) {
        response = noContentResponse(requestId);
      } else {
        response = jsonResponse(requestId, result, {
          status: options.successStatus,
        });
      }
      return finalizeResponse(response, requestId);
    } catch (error) {
      // If a protected call reached the API with a cached token that the API
      // now rejects (revoked/expired/disabled), remove the local record and
      // normalise the public error so the client can show session-expired UX.
      if (
        error instanceof AppError &&
        error.status === 401 &&
        authMode !== "public" &&
        sessionId
      ) {
        await getSessionService().removeSession(sessionId);
        const normalized = new AppError({
          code: ERROR_CODES.SESSION_EXPIRED,
          message: "Your session has ended. Please sign in again.",
          status: 401,
          requestId: error.requestId || requestId,
          cause: error,
        });
        return errorResponse(normalized, requestId);
      }
      return errorResponse(error, requestId);
    }
  };
}
