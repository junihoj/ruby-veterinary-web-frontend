import "server-only";

import { AppError, ERROR_CODES } from "@/shared/api/errors";
import type { AuthSessionContext } from "./session-service";

/**
 * Guard helpers used by BFF handlers and server pages. Cached roles/permissions
 * drive navigation and route guards only — the Nest API remains the
 * authorization authority for every call.
 */

export function requireSession(
  context: AuthSessionContext | null,
  requestId = "",
): AuthSessionContext {
  if (!context) {
    throw AppError.unauthenticated(
      "Please sign in to continue.",
      ERROR_CODES.UNAUTHENTICATED,
      requestId,
    );
  }
  return context;
}

export function hasPermission(
  session: { permissions: readonly string[] },
  permission: string,
): boolean {
  return session.permissions.includes(permission);
}

export function requireClient(
  context: AuthSessionContext | null,
  requestId = "",
): AuthSessionContext {
  const resolved = requireSession(context, requestId);
  if (resolved.session.kind !== "client") {
    throw AppError.forbidden("This area is for client accounts.", requestId);
  }
  return resolved;
}

export function requireStaff(
  context: AuthSessionContext | null,
  permission?: string,
  requestId = "",
): AuthSessionContext {
  const resolved = requireSession(context, requestId);
  if (resolved.session.kind !== "staff") {
    throw AppError.forbidden("Staff access is required.", requestId);
  }
  if (permission && !hasPermission(resolved.session, permission)) {
    throw AppError.forbidden("You do not have permission to do that.", requestId);
  }
  return resolved;
}
