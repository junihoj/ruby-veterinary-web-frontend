import "server-only";

import { createHash, randomUUID } from "node:crypto";
import { Redis } from "ioredis";

import { AppError } from "@/shared/api/errors";
import type { StoredSessionRecord } from "./session-types";

export interface SessionStore {
  get(sessionId: string): Promise<StoredSessionRecord | null>;
  set(
    sessionId: string,
    record: StoredSessionRecord,
    ttlSeconds: number,
  ): Promise<void>;
  delete(sessionId: string): Promise<void>;
  /** Returns a lock token when acquired, or null when another owner holds it. */
  acquireRefreshLock(sessionId: string, ttlMs: number): Promise<string | null>;
  releaseRefreshLock(sessionId: string, token: string): Promise<void>;
}

export function hashSessionId(sessionId: string): string {
  return createHash("sha256").update(sessionId).digest("hex");
}

export function sessionRedisKey(prefix: string, sessionId: string): string {
  return `${prefix}${hashSessionId(sessionId)}`;
}

export function sessionLockRedisKey(prefix: string, sessionId: string): string {
  return `${prefix}${hashSessionId(sessionId)}:lock`;
}

function isStoredSessionRecord(value: unknown): value is StoredSessionRecord {
  if (value === null || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.userId === "string" &&
    typeof record.email === "string" &&
    (typeof record.displayName === "string" || record.displayName === null) &&
    typeof record.emailVerified === "boolean" &&
    (record.kind === "client" || record.kind === "staff") &&
    Array.isArray(record.roles) &&
    record.roles.every((role) => typeof role === "string") &&
    Array.isArray(record.permissions) &&
    record.permissions.every((permission) => typeof permission === "string") &&
    typeof record.sealedTokens === "string" &&
    typeof record.accessExpiresAt === "number" &&
    typeof record.refreshExpiresAt === "number" &&
    typeof record.createdAt === "number" &&
    typeof record.lastSeenAt === "number"
  );
}

/**
 * In-memory session store for development and tests only. Production boots
 * require SESSION_REDIS_URL so sessions survive restarts and span processes.
 */
export class MemorySessionStore implements SessionStore {
  private readonly sessions = new Map<
    string,
    { record: StoredSessionRecord; expiresAt: number }
  >();
  private readonly locks = new Map<string, { token: string; expiresAt: number }>();
  private readonly now: () => number;

  constructor(options: { now?: () => number } = {}) {
    this.now = options.now ?? Date.now;
  }

  async get(sessionId: string): Promise<StoredSessionRecord | null> {
    const key = hashSessionId(sessionId);
    const entry = this.sessions.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= this.now()) {
      this.sessions.delete(key);
      return null;
    }
    return structuredClone(entry.record);
  }

  async set(
    sessionId: string,
    record: StoredSessionRecord,
    ttlSeconds: number,
  ): Promise<void> {
    this.sessions.set(hashSessionId(sessionId), {
      record: structuredClone(record),
      expiresAt: this.now() + ttlSeconds * 1000,
    });
  }

  async delete(sessionId: string): Promise<void> {
    this.sessions.delete(hashSessionId(sessionId));
  }

  async acquireRefreshLock(
    sessionId: string,
    ttlMs: number,
  ): Promise<string | null> {
    const key = hashSessionId(sessionId);
    const existing = this.locks.get(key);
    if (existing && existing.expiresAt > this.now()) {
      return null;
    }
    const token = randomUUID();
    this.locks.set(key, { token, expiresAt: this.now() + ttlMs });
    return token;
  }

  async releaseRefreshLock(sessionId: string, token: string): Promise<void> {
    const key = hashSessionId(sessionId);
    const existing = this.locks.get(key);
    if (existing && existing.token === token) {
      this.locks.delete(key);
    }
  }
}

const RELEASE_LOCK_SCRIPT = `if redis.call('get', KEYS[1]) == ARGV[1] then
  return redis.call('del', KEYS[1])
end
return 0`;

function toStoreError(cause: unknown): AppError {
  return new AppError({
    code: "SESSION_STORE_UNAVAILABLE",
    message: "We could not load your session right now. Please try again shortly.",
    status: 503,
    retryAfter: 2,
    cause,
  });
}

/** Redis-backed session store (production). Key = web:sess:<sha256(sessionId)>. */
export class RedisSessionStore implements SessionStore {
  private readonly prefix: string;
  private client: Redis | null = null;

  constructor(
    private readonly redisUrl: string,
    prefix = "web:sess:",
  ) {
    this.prefix = prefix;
  }

  async get(sessionId: string): Promise<StoredSessionRecord | null> {
    try {
      const raw = await (await this.connect()).get(
        sessionRedisKey(this.prefix, sessionId),
      );
      if (!raw) return null;
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        await this.delete(sessionId).catch(() => undefined);
        return null;
      }
      if (!isStoredSessionRecord(parsed)) {
        await this.delete(sessionId).catch(() => undefined);
        return null;
      }
      return parsed;
    } catch (cause) {
      if (cause instanceof AppError) throw cause;
      throw toStoreError(cause);
    }
  }

  async set(
    sessionId: string,
    record: StoredSessionRecord,
    ttlSeconds: number,
  ): Promise<void> {
    try {
      const client = await this.connect();
      const ttl = Math.max(1, Math.ceil(ttlSeconds));
      await client.set(
        sessionRedisKey(this.prefix, sessionId),
        JSON.stringify(record),
        "EX",
        ttl,
      );
    } catch (cause) {
      if (cause instanceof AppError) throw cause;
      throw toStoreError(cause);
    }
  }

  async delete(sessionId: string): Promise<void> {
    try {
      await (await this.connect()).del(
        sessionRedisKey(this.prefix, sessionId),
      );
    } catch (cause) {
      if (cause instanceof AppError) throw cause;
      throw toStoreError(cause);
    }
  }

  async acquireRefreshLock(
    sessionId: string,
    ttlMs: number,
  ): Promise<string | null> {
    try {
      const client = await this.connect();
      const token = randomUUID();
      const result = await client.set(
        sessionLockRedisKey(this.prefix, sessionId),
        token,
        "PX",
        Math.max(1, Math.ceil(ttlMs)),
        "NX",
      );
      return result === "OK" ? token : null;
    } catch (cause) {
      if (cause instanceof AppError) throw cause;
      throw toStoreError(cause);
    }
  }

  async releaseRefreshLock(sessionId: string, token: string): Promise<void> {
    try {
      const client = await this.connect();
      await client.eval(
        RELEASE_LOCK_SCRIPT,
        1,
        sessionLockRedisKey(this.prefix, sessionId),
        token,
      );
    } catch (cause) {
      if (cause instanceof AppError) throw cause;
      throw toStoreError(cause);
    }
  }

  private async connect(): Promise<Redis> {
    if (!this.client) {
      this.client = new Redis(this.redisUrl, {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        enableOfflineQueue: false,
        connectTimeout: 5_000,
      });
      this.client.on("error", () => {
        // handled by command errors mapped in toStoreError
      });
    }
    if (this.client.status === "wait") {
      await this.client.connect();
    }
    return this.client;
  }
}
