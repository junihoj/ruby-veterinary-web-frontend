import { describe, expect, it } from "vitest";

import {
  hasPermission,
  requireClient,
  requireSession,
  requireStaff,
} from "@/shared/api/server/guards";
import type { AuthSessionContext } from "@/shared/api/server/session-service";
import type { SessionKind } from "@/shared/api/server/session-types";

function context(kind: SessionKind, permissions: string[] = []): AuthSessionContext {
  return {
    sessionId: "session-1",
    session: {
      userId: "user-1",
      email: "user@example.test",
      displayName: null,
      emailVerified: true,
      kind,
      roles: [kind],
      permissions,
      accessToken: "access",
      accessExpiresAt: 1,
      refreshToken: "refresh",
      refreshExpiresAt: 2,
      createdAt: 1,
      lastSeenAt: 1,
    },
  };
}

describe("route guards", () => {
  it("requireSession rejects missing sessions with 401", () => {
    expect(() => requireSession(null, "req-1")).toThrow(/sign in/i);
    try {
      requireSession(null, "req-1");
    } catch (error) {
      expect(error).toMatchObject({
        status: 401,
        code: "UNAUTHENTICATED",
        requestId: "req-1",
      });
    }
  });

  it("requireSession returns the resolved context and guard helpers accept it", () => {
    const resolved = requireSession(context("client"), "req-1");
    expect(resolved.session.userId).toBe("user-1");
    expect(requireClient(resolved, "req-1")).toBe(resolved);
  });

  it("requireClient rejects staff accounts with 403", () => {
    expect(() => requireClient(context("staff"), "req-1")).toThrow(
      /client accounts/i,
    );
  });

  it("requireStaff checks both account kind and permission", () => {
    expect(() => requireStaff(context("client"), "inbox:read", "req-1")).toThrow(
      /staff access/i,
    );
    expect(() => requireStaff(context("staff"), "inbox:read", "req-1")).toThrow(
      /permission/i,
    );
    const staff = context("staff", ["inbox:read"]);
    expect(requireStaff(staff, "inbox:read", "req-1")).toBe(staff);
    expect(requireStaff(staff, undefined, "req-1")).toBe(staff);
  });

  it("hasPermission matches exact permission strings only", () => {
    const staff = context("staff", ["inbox:read"]);
    expect(hasPermission(staff.session, "inbox:read")).toBe(true);
    expect(hasPermission(staff.session, "inbox:write")).toBe(false);
  });
});
