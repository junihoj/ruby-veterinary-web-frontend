import "server-only";

import { getServerEnv } from "@/shared/config/env.server";
import { HttpSessionAuthClient } from "./session-auth-client";
import { SessionCryptor } from "./session-crypto";
import { SessionService } from "./session-service";
import {
  MemorySessionStore,
  RedisSessionStore,
  type SessionStore,
} from "./session-store";

const SESSION_SERVICE_KEY = Symbol.for("ruby-veterinary.session-service");

type SessionServiceGlobal = typeof globalThis & {
  [SESSION_SERVICE_KEY]?: SessionService | null;
};

/**
 * Lazy singleton so env validation and Redis connections happen at runtime.
 *
 * The instance is anchored on `globalThis` because Next dev compiles route
 * handlers and server components into separate module graphs within the same
 * process. Without the shared anchor, a memory-backed session created by a
 * login route handler is invisible to page guards and other route handlers.
 */
export function getSessionService(): SessionService {
  const holder = globalThis as SessionServiceGlobal;
  const existing = holder[SESSION_SERVICE_KEY];
  if (existing) return existing;

  const env = getServerEnv();
  const store: SessionStore = env.SESSION_REDIS_URL
    ? new RedisSessionStore(env.SESSION_REDIS_URL, env.SESSION_REDIS_KEY_PREFIX)
    : new MemorySessionStore();
  const instance = new SessionService({
    store,
    cryptor: new SessionCryptor(env.SESSION_ENCRYPTION_KEY),
    authClient: new HttpSessionAuthClient(),
    sessionTtlSeconds: env.SESSION_TTL_SECONDS,
    refreshSkewMs: env.SESSION_REFRESH_SKEW_SECONDS * 1000,
    lockTtlMs: env.SESSION_REFRESH_LOCK_TTL_MS,
    waitTimeoutMs: env.SESSION_REFRESH_WAIT_TIMEOUT_MS,
    pollIntervalMs: env.SESSION_REFRESH_POLL_INTERVAL_MS,
  });
  holder[SESSION_SERVICE_KEY] = instance;
  return instance;
}

/** Test helper: replace the singleton with a test double. */
export function setSessionServiceForTests(service: SessionService | null): void {
  (globalThis as SessionServiceGlobal)[SESSION_SERVICE_KEY] = service;
}
