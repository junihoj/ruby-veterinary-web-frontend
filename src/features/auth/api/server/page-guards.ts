import "server-only";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

import { AppError } from "@/shared/api/errors";
import {
  hasPermission,
  requireClient,
  requireSession,
  requireStaff,
} from "@/shared/api/server/guards";
import {
  getSessionCookieName,
  readSessionCookieValue,
} from "@/shared/api/server/session-cookie";
import type { AuthSessionContext } from "@/shared/api/server/session-service";
import { getSessionService } from "@/shared/api/server/session-service-instance";
import { getServerEnv } from "@/shared/config/env.server";
import { resolveClientIp } from "@/shared/lib/client-ip";
import { resolveRequestId } from "@/shared/lib/request-id";
import { buildLoginHref, buildStaffLoginHref } from "@/shared/lib/safe-redirect";

export interface PageSessionState {
  session: AuthSessionContext | null;
  hadCookie: boolean;
  invalid: boolean;
}

/**
 * Resolve the current session inside Server Components and distinguish a
 * missing cookie from a stale/expired/revoked one so redirects can explain
 * why the user was signed out.
 */
export async function getPageSessionState(): Promise<PageSessionState> {
  const env = getServerEnv();
  const cookieStore = await cookies();
  const sessionId = readSessionCookieValue(
    cookieStore.get(getSessionCookieName(env.NODE_ENV))?.value,
  );
  if (!sessionId) {
    return { session: null, hadCookie: false, invalid: false };
  }

  const requestHeaders = await headers();
  const requestId = resolveRequestId(requestHeaders.get("x-request-id"));
  const clientIp = resolveClientIp(
    requestHeaders,
    env.TRUSTED_CLIENT_IP_HEADER,
  );

  try {
    const session = await getSessionService().getSession(sessionId, {
      requestId,
      clientIp,
      userAgent: requestHeaders.get("user-agent"),
    });
    if (!session) {
      return { session: null, hadCookie: true, invalid: true };
    }
    return { session: { sessionId, session }, hadCookie: true, invalid: false };
  } catch (error) {
    if (error instanceof AppError && error.status === 401) {
      return { session: null, hadCookie: true, invalid: true };
    }
    throw error;
  }
}

/**
 * Resolve the current session inside Server Components. Returns null for
 * missing/invalid sessions; transient dependency failures (503) propagate so
 * the error boundary can show a degraded state instead of a login redirect.
 */
export async function getPageSession(): Promise<AuthSessionContext | null> {
  const state = await getPageSessionState();
  return state.session;
}

/** Request metadata forwarded by authenticated server-component loaders. */
export async function getPageRequestContext(): Promise<{
  requestId: string;
  clientIp: string | null;
  userAgent: string | null;
}> {
  const env = getServerEnv();
  const requestHeaders = await headers();
  return {
    requestId: resolveRequestId(requestHeaders.get("x-request-id")),
    clientIp: resolveClientIp(
      requestHeaders,
      env.TRUSTED_CLIENT_IP_HEADER,
    ),
    userAgent: requestHeaders.get("user-agent"),
  };
}

/**
 * Remove a local session whose API token was rejected and redirect to login
 * with a neutral session-ended notice and the current path preserved.
 */
export async function expireSessionAndRedirect(
  sessionId: string,
  returnTo: string,
): Promise<never> {
  await getSessionService().removeSession(sessionId).catch(() => undefined);
  redirect(
    buildLoginHref(returnTo, "/account", { reason: "session-expired" }),
  );
}

export interface PageGuardOptions {
  loginPath?: string;
  returnTo?: string;
  fallbackReturnTo?: string;
}

export async function requireSessionPage(
  options: PageGuardOptions = {},
): Promise<AuthSessionContext> {
  const state = await getPageSessionState();
  if (state.session) return requireSession(state.session);

  const loginHref =
    options.loginPath ??
    buildLoginHref(
      options.returnTo,
      options.fallbackReturnTo,
      state.invalid ? { reason: "session-expired" } : {},
    );
  redirect(loginHref);
}

export async function requireClientPage(
  returnTo = "/account",
): Promise<AuthSessionContext> {
  const state = await getPageSessionState();
  if (!state.session) {
    redirect(
      buildLoginHref(
        returnTo,
        "/account",
        state.invalid ? { reason: "session-expired" } : {},
      ),
    );
  }
  if (state.session.session.kind !== "client") {
    redirect("/staff");
  }
  return requireClient(state.session);
}

export async function requireStaffPage(
  returnTo = "/staff",
  permission?: string,
): Promise<AuthSessionContext> {
  const state = await getPageSessionState();
  if (!state.session) {
    redirect(
      buildStaffLoginHref(
        returnTo,
        "/staff",
        state.invalid ? { reason: "session-expired" } : {},
      ),
    );
  }
  if (state.session.session.kind !== "staff") {
    redirect("/account");
  }
  const resolved = requireStaff(state.session, permission);
  return resolved;
}

export async function getPagePermission(permission: string): Promise<boolean> {
  const state = await getPageSessionState();
  if (!state.session) return false;
  return hasPermission(state.session.session, permission);
}
