// @vitest-environment jsdom
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";

import { apiFetch } from "@/shared/api/client";
import { SESSION_EXPIRED_EVENT } from "@/shared/lib/session-events";

import { server } from "../msw/server";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("apiFetch session expiry event", () => {
  it("dispatches the event for protected 401 session failures", async () => {
    const listener = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, listener);
    server.use(
      http.get("http://localhost:3001/api/protected", () =>
        HttpResponse.json(
          {
            error: {
              code: "SESSION_EXPIRED",
              message: "Your session has ended.",
              requestId: "req-1",
            },
          },
          { status: 401 },
        ),
      ),
    );
    await expect(
      apiFetch("http://localhost:3001/api/protected"),
    ).rejects.toMatchObject({ status: 401, code: "SESSION_EXPIRED" });
    expect(listener).toHaveBeenCalledTimes(1);
    window.removeEventListener(SESSION_EXPIRED_EVENT, listener);
  });

  it("does not dispatch for guest-facing 401 UNAUTHENTICATED responses", async () => {
    const listener = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, listener);
    server.use(
      http.post("http://localhost:3001/api/cart/items", () =>
        HttpResponse.json(
          {
            error: {
              code: "UNAUTHENTICATED",
              message: "Please sign in to continue.",
              requestId: "req-guest",
            },
          },
          { status: 401 },
        ),
      ),
    );
    await expect(
      apiFetch("http://localhost:3001/api/cart/items", {
        method: "POST",
        json: { variantId: "var_1", quantity: 1 },
      }),
    ).rejects.toMatchObject({ status: 401, code: "UNAUTHENTICATED" });
    expect(listener).not.toHaveBeenCalled();
    window.removeEventListener(SESSION_EXPIRED_EVENT, listener);
  });

  it("does not dispatch for wrong-password login failures", async () => {
    const listener = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, listener);
    server.use(
      http.post("http://localhost:3001/api/auth/login", () =>
        HttpResponse.json(
          {
            error: {
              code: "INVALID_CREDENTIALS",
              message: "Invalid email or password.",
              requestId: "req-2",
            },
          },
          { status: 401 },
        ),
      ),
    );
    await expect(
      apiFetch("http://localhost:3001/api/auth/login", {
        method: "POST",
        json: { email: "a@b.co", password: "wrong" },
      }),
    ).rejects.toMatchObject({ status: 401, code: "INVALID_CREDENTIALS" });
    expect(listener).not.toHaveBeenCalled();
    window.removeEventListener(SESSION_EXPIRED_EVENT, listener);
  });
});
