import "server-only";

import { AppError, ERROR_CODES } from "@/shared/api/errors";
import {
  createBffHandler,
  type BffContext,
  type BffRouteHandler,
} from "@/shared/api/server/bff-handler";
import { jsonResponse, noContentResponse } from "@/shared/api/server/responses";
import { getServerEnv } from "@/shared/config/env.server";
import { getSessionService } from "@/shared/api/server/session-service-instance";
import {
  buildClearSessionCookie,
  buildSessionCookie,
} from "@/shared/api/server/session-cookie";
import { HttpSessionAuthClient } from "@/shared/api/server/session-auth-client";
import type { AuthSessionContext } from "@/shared/api/server/session-service";
import type { SessionRecord } from "@/shared/api/server/session-types";

import {
  forgotPasswordRequestSchema,
  loginRequestSchema,
  registerRequestSchema,
  resetPasswordRequestSchema,
  verifyEmailRequestSchema,
  type SessionUserResponse,
} from "../schemas";
import {
  forgotPasswordUpstream,
  loginUpstream,
  registerUpstream,
  resendEmailVerificationUpstream,
  resetPasswordUpstream,
  verifyEmailUpstream,
  type UpstreamLoginResponse,
} from "./upstream";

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

function withSetCookie(response: Response, cookie: string): Response {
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

async function destroyExistingSession(
  ctx: BffContext<unknown>,
): Promise<void> {
  if (!ctx.sessionId) return;
  await getSessionService().destroySession(ctx.sessionId, {
    requestId: ctx.requestId,
    clientIp: ctx.clientIp,
    userAgent: ctx.userAgent,
  });
}

async function issueSessionResponse(
  ctx: BffContext<unknown>,
  upstream: UpstreamLoginResponse,
): Promise<Response> {
  const created = await getSessionService().createSession(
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
    jsonResponse(ctx.requestId, { user: toSessionUser(created.session) }, { status: 200 }),
    sessionCookieFor(created.sessionId),
  );
}

/** POST /api/auth/login - exchange credentials for an opaque BFF session. */
export const loginHandler: BffRouteHandler = createBffHandler(
  {
    auth: "public",
    csrf: true,
    schema: loginRequestSchema,
    successStatus: 200,
  },
  async (ctx) => {
    // Best-effort cleanup of an existing session so signing in as another
    // account does not leave an orphaned refresh token behind.
    await destroyExistingSession(ctx);

    const upstream = await loginUpstream({
      email: ctx.body.email,
      password: ctx.body.password,
      requestId: ctx.requestId,
      clientIp: ctx.clientIp,
      userAgent: ctx.userAgent,
    });

    return issueSessionResponse(ctx, upstream);
  },
);

/**
 * POST /api/auth/staff/login — staff-only sign-in. Client credentials are
 * rejected without creating a session; the upstream token pair is revoked.
 */
export const staffLoginHandler: BffRouteHandler = createBffHandler(
  {
    auth: "public",
    csrf: true,
    schema: loginRequestSchema,
    successStatus: 200,
  },
  async (ctx) => {
    const upstream = await loginUpstream({
      email: ctx.body.email,
      password: ctx.body.password,
      requestId: ctx.requestId,
      clientIp: ctx.clientIp,
      userAgent: ctx.userAgent,
    });

    if (upstream.user.kind !== "staff") {
      await new HttpSessionAuthClient()
        .logout({
          refreshToken: upstream.tokens.refreshToken,
          accessToken: upstream.tokens.accessToken,
          requestId: ctx.requestId,
          clientIp: ctx.clientIp,
          userAgent: ctx.userAgent,
        })
        .catch(() => undefined);
      throw AppError.forbidden(
        "This sign-in is for clinic staff. Please use the client sign-in page.",
        ctx.requestId,
      );
    }

    await destroyExistingSession(ctx);
    return issueSessionResponse(ctx, upstream);
  },
);

/**
 * POST /api/auth/register — create a client account. Registration does not
 * create a session; the user verifies their email and then signs in.
 */
export const registerHandler: BffRouteHandler = createBffHandler(
  {
    auth: "public",
    csrf: true,
    schema: registerRequestSchema,
    successStatus: 201,
  },
  async (ctx) => {
    const user = await registerUpstream(ctx.body, {
      requestId: ctx.requestId,
      clientIp: ctx.clientIp,
      userAgent: ctx.userAgent,
    });
    return { user };
  },
);

/** POST /api/auth/forgot-password — neutral accepted response. */
export const forgotPasswordHandler: BffRouteHandler = createBffHandler(
  {
    auth: "public",
    csrf: true,
    schema: forgotPasswordRequestSchema,
    successStatus: 202,
  },
  async (ctx) =>
    forgotPasswordUpstream(ctx.body, {
      requestId: ctx.requestId,
      clientIp: ctx.clientIp,
      userAgent: ctx.userAgent,
    }),
);

/** POST /api/auth/reset-password — consumes a signed single-use token. */
export const resetPasswordHandler: BffRouteHandler = createBffHandler(
  {
    auth: "public",
    csrf: true,
    schema: resetPasswordRequestSchema,
  },
  async (ctx) => {
    await resetPasswordUpstream(ctx.body, {
      requestId: ctx.requestId,
      clientIp: ctx.clientIp,
      userAgent: ctx.userAgent,
    });
    return undefined;
  },
);

/**
 * POST /api/auth/verify-email — verify a signed token and update the cached
 * emailVerified flag when the caller already has a session.
 */
export const verifyEmailHandler: BffRouteHandler = createBffHandler(
  {
    auth: "optional",
    csrf: true,
    schema: verifyEmailRequestSchema,
    successStatus: 200,
  },
  async (ctx) => {
    const result = await verifyEmailUpstream(ctx.body, {
      requestId: ctx.requestId,
      clientIp: ctx.clientIp,
      userAgent: ctx.userAgent,
    });
    if (ctx.sessionId && ctx.session) {
      await getSessionService()
        .markEmailVerified(ctx.sessionId)
        .catch(() => undefined);
    }
    return result;
  },
);

/** POST /api/auth/resend-verification — requires a signed-in session. */
export const resendVerificationHandler: BffRouteHandler = createBffHandler(
  {
    auth: "session",
    csrf: true,
    successStatus: 202,
  },
  async (ctx) => {
    const session = ctx.session as AuthSessionContext | null;
    if (!session) {
      throw AppError.unauthenticated(
        "Please sign in to resend your verification email.",
        ERROR_CODES.UNAUTHENTICATED,
        ctx.requestId,
      );
    }
    return resendEmailVerificationUpstream({
      accessToken: session.session.accessToken,
      requestId: ctx.requestId,
      clientIp: ctx.clientIp,
      userAgent: ctx.userAgent,
    });
  },
);

/**
 * GET /api/auth/session - safe profile for the account menu and page hydration.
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
        return withSetCookie(
          response,
          buildClearSessionCookie(getServerEnv().NODE_ENV),
        );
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
 * POST /api/auth/refresh - force a single-flight refresh for the current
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
 * POST /api/auth/logout - best-effort Nest revocation, local session deletion,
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
    return withSetCookie(
      response,
      buildClearSessionCookie(getServerEnv().NODE_ENV),
    );
  },
);
