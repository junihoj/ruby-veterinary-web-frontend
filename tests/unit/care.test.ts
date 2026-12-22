import { http, HttpResponse } from "msw";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { appointmentRequestHandler } from "@/features/care/server";
import {
  appointmentRequestApiSchema,
  appointmentRequestFormSchema,
} from "@/features/care/api/schemas";

import { server } from "../msw/server";

const APP_ORIGIN = "http://localhost:3001";
const API_BASE = "http://localhost:3000/api/v1";

const VALID = {
  contactName: "Sam Owner",
  contactPhone: "+2348012345678",
  contactEmail: "owner@example.test",
  petName: "Biscuit",
  petSpecies: "dog",
  reason: "Biscuit has been limping on her back leg since yesterday.",
  urgency: "soon",
};

function request(
  body: unknown,
  headers: Record<string, string> = {},
): NextRequest {
  const merged = new Headers({ origin: APP_ORIGIN, ...headers });
  merged.set("content-type", "application/json");
  return new NextRequest(new URL("/api/appointment-requests", APP_ORIGIN), {
    method: "POST",
    headers: merged,
    body: JSON.stringify(body),
  });
}

interface Body {
  data?: { appointmentRequestId?: string; status?: string };
  error?: { code: string; details?: Array<{ field: string }> };
}

describe("appointment request validation", () => {
  it("accepts a valid request and rejects bad phone or windows", () => {
    expect(appointmentRequestApiSchema.safeParse(VALID).success).toBe(true);
    const badPhone = appointmentRequestApiSchema.safeParse({
      ...VALID,
      contactPhone: "08012345678",
    });
    expect(badPhone.success).toBe(false);
    const badWindow = appointmentRequestApiSchema.safeParse({
      ...VALID,
      preferredWindowStart: "2026-12-23T10:00",
      preferredWindowEnd: "2026-12-23T09:00",
    });
    expect(badWindow.success).toBe(false);
    const form = appointmentRequestFormSchema.safeParse({
      ...VALID,
      consent: false,
    });
    expect(form.success).toBe(false);
  });
});

describe("appointment request BFF handler", () => {
  it("validates, forwards idempotency key and right-most client IP, and returns 201", async () => {
    const receivedBodies: unknown[] = [];
    const receivedHeaders: Headers[] = [];
    server.use(
      http.post(`${API_BASE}/appointment-requests`, async ({ request }) => {
        receivedBodies.push(await request.json());
        receivedHeaders.push(request.headers);
        return HttpResponse.json(
          {
            data: {
              appointmentRequestId: "apt_00000000-0000-4000-8000-000000000001",
              status: "submitted",
            },
            meta: { requestId: "upstream" },
          },
          { status: 201 },
        );
      }),
    );

    const response = await appointmentRequestHandler(
      request(VALID, {
        "idempotency-key": "3b241101-e2bb-4255-8caf-4136c566a962",
        "x-forwarded-for": "198.51.100.7, 203.0.113.9",
        "x-request-id": "req-care-1",
      }),
    );

    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(receivedBodies[0]).toEqual(VALID);
    expect(receivedHeaders[0]?.get("idempotency-key")).toBe(
      "3b241101-e2bb-4255-8caf-4136c566a962",
    );
    expect(receivedHeaders[0]?.get("x-forwarded-for")).toBe("203.0.113.9");
    expect(receivedHeaders[0]?.get("x-request-id")).toBe("req-care-1");
    const body = (await response.json()) as Body;
    expect(body.data?.appointmentRequestId).toMatch(/^apt_/);
  });

  it("returns 422 field errors without calling the upstream", async () => {
    let called = false;
    server.use(
      http.post(`${API_BASE}/appointment-requests`, () => {
        called = true;
        return HttpResponse.json({ data: {} });
      }),
    );
    const response = await appointmentRequestHandler(
      request({ ...VALID, contactPhone: "bad", reason: "" }),
    );
    expect(response.status).toBe(422);
    expect(called).toBe(false);
    const body = (await response.json()) as Body;
    expect(body.error?.details?.map((detail) => detail.field)).toEqual(
      expect.arrayContaining(["contactPhone", "reason"]),
    );
  });

  it("rejects missing CSRF signals", async () => {
    const headers = new Headers({ "content-type": "application/json" });
    const req = new NextRequest(
      new URL("/api/appointment-requests", APP_ORIGIN),
      { method: "POST", headers, body: JSON.stringify(VALID) },
    );
    const response = await appointmentRequestHandler(req);
    expect(response.status).toBe(403);
  });

  it("maps upstream rate limits with Retry-After", async () => {
    server.use(
      http.post(`${API_BASE}/appointment-requests`, () =>
        HttpResponse.json(
          {
            error: {
              code: "RATE_LIMITED",
              message: "Too many requests.",
              requestId: "upstream",
            },
          },
          { status: 429, headers: { "Retry-After": "600" } },
        ),
      ),
    );
    const response = await appointmentRequestHandler(request(VALID));
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("600");
  });
});
