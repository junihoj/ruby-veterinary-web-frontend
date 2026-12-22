import { describe, expect, it } from "vitest";

import {
  MemorySessionStore,
  hashSessionId,
  sessionLockRedisKey,
  sessionRedisKey,
} from "@/shared/api/server/session-store";
import type { StoredSessionRecord } from "@/shared/api/server/session-types";

const BASE_RECORD: StoredSessionRecord = {
  userId: "user-1",
  email: "owner@example.test",
  displayName: null,
  emailVerified: true,
  kind: "client",
  roles: ["client"],
  permissions: [],
  sealedTokens: "v1.iv.tag.data",
  accessExpiresAt: 100,
  refreshExpiresAt: 200,
  createdAt: 10,
  lastSeenAt: 10,
};

describe("session store hashing", () => {
  it("hashes the session ID and never places the raw value in Redis keys", () => {
    const sessionId = "super-secret-session-id";
    const hash = hashSessionId(sessionId);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toContain(sessionId);

    const key = sessionRedisKey("web:sess:", sessionId);
    expect(key).toBe(`web:sess:${hash}`);
    expect(key).not.toContain(sessionId);
    expect(sessionLockRedisKey("web:sess:", sessionId)).toBe(
      `web:sess:${hash}:lock`,
    );
  });
});

describe("MemorySessionStore", () => {
  it("stores isolated copies and expires entries by TTL", async () => {
    let now = 1_000;
    const store = new MemorySessionStore({ now: () => now });
    await store.set("s1", BASE_RECORD, 10);

    const fetched = await store.get("s1");
    expect(fetched).toEqual(BASE_RECORD);
    fetched!.email = "tampered@example.test";
    expect((await store.get("s1"))?.email).toBe(BASE_RECORD.email);

    now += 10_000;
    expect(await store.get("s1")).toBeNull();
  });

  it("deletes entries", async () => {
    const store = new MemorySessionStore();
    await store.set("s1", BASE_RECORD, 60);
    await store.delete("s1");
    expect(await store.get("s1")).toBeNull();
  });

  it("grants one refresh lock at a time and releases only by token owner", async () => {
    let now = 5_000;
    const store = new MemorySessionStore({ now: () => now });

    const first = await store.acquireRefreshLock("s1", 100);
    expect(first).toBeTruthy();
    expect(await store.acquireRefreshLock("s1", 100)).toBeNull();

    await store.releaseRefreshLock("s1", "wrong-token");
    expect(await store.acquireRefreshLock("s1", 100)).toBeNull();

    await store.releaseRefreshLock("s1", first!);
    const second = await store.acquireRefreshLock("s1", 100);
    expect(second).toBeTruthy();

    // An expired lock can be re-acquired without explicit release.
    now += 101;
    const third = await store.acquireRefreshLock("s1", 100);
    expect(third).toBeTruthy();
    expect(third).not.toBe(second);
  });
});
