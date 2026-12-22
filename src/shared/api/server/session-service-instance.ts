import "server-only";

import { getServerEnv } from "@/shared/config/env.server";
import { HttpSessionAuthClient } from "./session-auth-client";
import { SessionCryptor } from "./session-crypto";
import { SessionService } from "./session-service";
import { MemorySessionStore, RedisSessionStore, type SessionStore } from "./session-store";

let instance: SessionService | null = null;

/** Lazy singleton so env validation and Redis connections happen at runtime. */
export function getSessionService(): SessionService {
  if (instance) return instance;
  const env = getServerEnv();
  const store: SessionStore = env.SESSION_REDIS_URL
    ? new RedisSessionStore(env.SESSION_REDIS_URL, env.SESSION_REDIS_KEY_PREFIX)
    : new MemorySessionStore();
  instance = new SessionService({
    store,
    cryptor: new SessionCryptor(env.SESSION_ENCRYPTION_KEY),
    authClient: new HttpSessionAuthClient(),
    sessionTtlSeconds: env.SESSION_TTL_SECONDS,
    refreshSkewMs: env.SESSION_REFRESH_SKEW_SECONDS * 1000,
    lockTtlMs: env.SESSION_REFRESH_LOCK_TTL_MS,
    waitTimeoutMs: env.SESSION_REFRESH_WAIT_TIMEOUT_MS,
    pollIntervalMs: env.SESSION_REFRESH_POLL_INTERVAL_MS,
  });
  return instance;
}

/** Test helper: replace the singleton with a test double. */
export function setSessionServiceForTests(service: SessionService | null): void {
  instance = service;
}
