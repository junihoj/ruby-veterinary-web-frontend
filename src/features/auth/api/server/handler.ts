import "server-only";

import {
  createBffHandler,
  type BffRouteHandler,
} from "@/shared/api/server/bff-handler";
import { jsonResponse, noContentResponse } from "@/shared/api/server/responses";
import { getServerEnv } from "@/shared/config/env.server";
import { getSessionService } from "@/shared/api/server/session-service-instance";
import {
  buildClearSessionCookie,
  buildSessionCookie,
} from "@/shared/api/server/session-cookie";
import type { SessionRecord } from "@/shared/api/server/session-types";

import { loginRequestSchema, type SessionUserResponse } from "../schemas";
import { loginUpstream } from "./upstream";

function toSessionUser(session: SessionRecord): SessionUserResponse {
  return {
    id: session.userId,
    email: session.email,
    displayName: session.displayName,
    kind: session.kind,
    roles: session.roles,
    permissions: session.permissions,
    emailVerified: session.emailVerified,
  };
}

function withSetCookie(
  response: Response,
  cookie: string,
): Response {
  const headers = new Headers(response.headers);
  headers.append("Set-Cookie", cookie);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function sessionCookieFor(sessionId: string): string {
  const env = getServerEnv();
  return buildSessionCookie(sessionId, {
    maxAgeSeconds: env.SESSION_TTL_SECONDS,
    nodeEnv: env.NODE_ENV,
  });
}

/** POST /api/auth/login — exchange credentials for an opaque BFF session. */
export const loginHandler: BffRouteHandler = createBffHandler(
  {
    auth: "public",
    csrf: true,
    schema: loginRequestSchema,
    successStatus: 200,
  },
  async (ctx) => {
    const sessionService = getSessionService();

    // Best-effort cleanup of an existing session so signing in as another
    // account does not leave an orphaned refresh token behind.
    if (ctx.sessionId) {
      await sessionService.destroySession(ctx.sessionId, {
        requestId: ctx.requestId,
        clientIp: ctx.clientIp,
        userAgent: ctx.userAgent,
      });
    }

    const upstream = await loginUpstream({
      email: ctx.body.email,
      password: ctx.body.password,
      requestId: ctx.requestId,
      clientIp: ctx.clientIp,
      userAgent: ctx.userAgent,
    });

    const created = await sessionService.createSession(
      {
        tokens: upstream.tokens,
        user: {
          id: upstream.user.id,
          email: upstream.user.email,
          displayName: upstream.user.displayName,
          kind: upstream.user.kind,
          roles: upstream.user.roles,
          emailVerified: upstream.user.emailVerified,
        },
      },
      {
        requestId: ctx.requestId,
        clientIp: ctx.clientIp,
        userAgent: ctx.userAgent,
      },
    );

    return withSetCookie(
      jsonResponse(
        ctx.requestId,
        { user: toSessionUser(created.session) },
        { status: 200 },
      ),
      sessionCookieFor(created.sessionId),
    );
  },
);

/**
 * GET /api/auth/session — safe profile for the account menu and page hydration.
 * Returns 200 with `authenticated: false` when no session is present so public
 * pages never log a 401; invalid sessions are cleared via Set-Cookie.
 */
export const sessionHandler: BffRouteHandler = createBffHandler(
  { auth: "optional", csrf: false },
  async (ctx) => {
    if (!ctx.session) {
      const response = jsonResponse(ctx.requestId, {
        authenticated: false,
        user: null,
      });
      if (ctx.sessionInvalid) {
        return withSetCookie(response, buildClearSessionCookie(getServerEnv().NODE_ENV));
      }
      return response;
    }

    return jsonResponse(ctx.requestId, {
      authenticated: true,
      user: toSessionUser(ctx.session.session),
    });
  },
);

/**
 * POST /api/auth/refresh — force a single-flight refresh for the current
 * session. Missing/invalid sessions return 401 and clear the cookie.
 */
export const refreshHandler: BffRouteHandler = createBffHandler(
  {
    auth: "session",
    csrf: true,
    forceRefresh: true,
    successStatus: 200,
  },
  async (ctx) => {
    const session = ctx.session;
    if (!session) {
      // createBffHandler guards auth: "session" before reaching this handler.
      throw new Error("refreshHandler requires an authenticated session");
    }
    return withSetCookie(
      jsonResponse(ctx.requestId, {
        user: toSessionUser(session.session),
      }),
      sessionCookieFor(session.sessionId),
    );
  },
);

/**
 * POST /api/auth/logout — best-effort Nest revocation, local session deletion,
 * and cookie clear. Idempotent even when the session is already gone.
 */
export const logoutHandler: BffRouteHandler = createBffHandler(
  { auth: "public", csrf: true },
  async (ctx) => {
    if (ctx.sessionId) {
      await getSessionService().destroySession(ctx.sessionId, {
        requestId: ctx.requestId,
        clientIp: ctx.clientIp,
        userAgent: ctx.userAgent,
      });
    }
    const response = noContentResponse(ctx.requestId);
    return withSetCookie(response, buildClearSessionCookie(getServerEnv().NODE_ENV));
  },
);
