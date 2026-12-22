import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { apiFetch } from "@/shared/api/client";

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
