import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { apiFetch, apiFetchEnvelope } from "@/shared/api/client";

import { server } from "../msw/server";

describe("apiFetch", () => {
  it("unwraps the BFF data envelope", async () => {
    server.use(
      http.get("http://localhost:3001/api/demo", () =>
        HttpResponse.json({
          data: { hello: "world" },
          meta: { requestId: "req-1" },
        }),
      ),
    );
    await expect(
      apiFetch<{ hello: string }>("http://localhost:3001/api/demo"),
    ).resolves.toEqual({ hello: "world" });
  });

  it("keeps envelope meta (e.g. pagination) via apiFetchEnvelope", async () => {
    server.use(
      http.get("http://localhost:3001/api/orders", () =>
        HttpResponse.json({
          data: [{ id: "ord_1" }],
          meta: {
            requestId: "req-meta",
            pagination: { limit: 20, cursor: "ord_1", hasMore: true },
          },
        }),
      ),
    );
    const result = await apiFetchEnvelope<
      Array<{ id: string }>,
      { pagination?: { cursor: string | null; hasMore: boolean } }
    >("http://localhost:3001/api/orders");
    expect(result.data).toEqual([{ id: "ord_1" }]);
    expect(result.meta?.pagination).toEqual({
      limit: 20,
      cursor: "ord_1",
      hasMore: true,
    });
  });

  it("returns undefined for 204 responses", async () => {
    server.use(
      http.post("http://localhost:3001/api/demo", () =>
        new HttpResponse(null, { status: 204 }),
      ),
    );
    await expect(
      apiFetch("http://localhost:3001/api/demo", { method: "POST" }),
    ).resolves.toBeUndefined();
  });

  it("maps error envelopes to AppError with request ID and Retry-After", async () => {
    server.use(
      http.post("http://localhost:3001/api/demo", () =>
        HttpResponse.json(
          {
            error: {
              code: "RATE_LIMITED",
              message: "Too many attempts. Try again soon.",
              requestId: "req-2",
            },
          },
          {
            status: 429,
            headers: {
              "Retry-After": "30",
              "X-Request-Id": "req-2",
            },
          },
        ),
      ),
    );

    await expect(
      apiFetch("http://localhost:3001/api/demo", {
        method: "POST",
        json: { a: 1 },
      }),
    ).rejects.toMatchObject({
      code: "RATE_LIMITED",
      status: 429,
      retryAfter: 30,
      requestId: "req-2",
    });
  });
});
