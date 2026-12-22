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

/**
 * Resolve the current session inside Server Components. Returns null for
 * missing/invalid sessions; transient dependency failures (503) propagate so
 * the error boundary can show a degraded state instead of a login redirect.
 */
export async function getPageSession(): Promise<AuthSessionContext | null> {
  const env = getServerEnv();
  const cookieStore = await cookies();
  const sessionId = readSessionCookieValue(
    cookieStore.get(getSessionCookieName(env.NODE_ENV))?.value,
  );
  if (!sessionId) return null;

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
    return session ? { sessionId, session } : null;
  } catch (error) {
    if (error instanceof AppError && error.status === 401) return null;
    throw error;
  }
}

export interface PageGuardOptions {
  loginPath?: string;
  returnTo?: string;
  fallbackReturnTo?: string;
}

export async function requireSessionPage(
  options: PageGuardOptions = {},
): Promise<AuthSessionContext> {
  const context = await getPageSession();
  if (context) return requireSession(context);

  const loginHref =
    options.loginPath ?? buildLoginHref(options.returnTo, options.fallbackReturnTo);
  redirect(loginHref);
}

export async function requireClientPage(
  returnTo = "/account",
): Promise<AuthSessionContext> {
  const context = await getPageSession();
  if (!context) {
    redirect(buildLoginHref(returnTo, "/account"));
  }
  if (context.session.kind !== "client") {
    redirect("/staff");
  }
  return requireClient(context);
}

export async function requireStaffPage(
  returnTo = "/staff",
  permission?: string,
): Promise<AuthSessionContext> {
  const context = await getPageSession();
  if (!context) {
    redirect(buildStaffLoginHref(returnTo, "/staff"));
  }
  if (context.session.kind !== "staff") {
    redirect("/account");
  }
  const resolved = requireStaff(context, permission);
  return resolved;
}

export async function getPagePermission(permission: string): Promise<boolean> {
  const context = await getPageSession();
  if (!context) return false;
  return hasPermission(context.session, permission);
}
