import { http, HttpResponse } from "msw";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { getArticleBySlug, getArticles } from "@/features/publishing/server";
import { newsletterSubscribeHandler } from "@/features/publishing/server";
import { newsletterSubscribeSchema } from "@/features/publishing/api/schemas";

import { server } from "../msw/server";

const APP_ORIGIN = "http://localhost:3001";
const API_BASE = "http://localhost:3000/api/v1";

const ARTICLE = {
  id: "art_00000000-0000-4000-8000-000000000001",
  slug: "dental-care-basics",
  title: "Dental Care Basics for Dogs",
  excerpt: "A simple routine for healthier teeth.",
  coverObjectKey: null,
  coverUrl: null,
  status: "published",
  tags: [],
  publishedAt: "2026-03-05T10:30:00.000Z",
  createdAt: "2026-03-05T10:30:00.000Z",
  updatedAt: "2026-03-05T10:30:00.000Z",
  bodyMd: "Start with a soft toothbrush.",
  related: [],
  images: [],
};

function newsletterRequest(body: unknown, origin: string | null = APP_ORIGIN) {
  const headers = new Headers();
  if (origin) headers.set("origin", origin);
  headers.set("content-type", "application/json");
  return new NextRequest(new URL("/api/newsletter/subscribe", APP_ORIGIN), {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

describe("publishing public loaders", () => {
  it("passes category/tag filters and pagination to the API", async () => {
    const urls: string[] = [];
    server.use(
      http.get(`${API_BASE}/articles`, ({ request }) => {
        urls.push(request.url);
        return HttpResponse.json({
          data: [ARTICLE],
          meta: {
            requestId: "upstream",
            pagination: { limit: 100, cursor: null, hasMore: false },
          },
        });
      }),
    );
    const articles = await getArticles({ category: "dog-care", tag: "dental" });
    expect(articles).toHaveLength(1);
    expect(urls[0]).toContain("category=dog-care");
    expect(urls[0]).toContain("tag=dental");
    expect(urls[0]).toContain("limit=100");
  });

  it("turns an API 301 article response into a redirect result", async () => {
    server.use(
      http.get(`${API_BASE}/articles/old-slug`, () =>
        HttpResponse.json(
          { canonicalSlug: "new-slug" },
          { status: 301, headers: { Location: "/api/v1/articles/new-slug" } },
        ),
      ),
    );
    const result = await getArticleBySlug("old-slug");
    expect(result).toEqual({ kind: "redirect", canonicalSlug: "new-slug" });
  });
});

describe("newsletter subscribe BFF handler", () => {
  it("validates and returns the neutral subscription response", async () => {
    let receivedBody: unknown;
    server.use(
      http.post(`${API_BASE}/newsletter/subscribe`, async ({ request }) => {
        receivedBody = await request.json();
        return HttpResponse.json(
          {
            data: { email: "owner@example.test", status: "pending" },
            meta: { requestId: "upstream" },
          },
          { status: 201 },
        );
      }),
    );
    const response = await newsletterSubscribeHandler(
      newsletterRequest({
        email: " OWNER@Example.TEST ",
        source: "footer",
      }),
    );
    expect(response.status).toBe(201);
    expect(receivedBody).toEqual({
      email: "owner@example.test",
      source: "footer",
    });
    const body = (await response.json()) as {
      data?: { email?: string; status?: string };
    };
    expect(body.data).toEqual({
      email: "owner@example.test",
      status: "pending",
    });
  });

  it("maps validation and CSRF failures", async () => {
    const invalid = await newsletterSubscribeHandler(
      newsletterRequest({ email: "bad" }),
    );
    expect(invalid.status).toBe(422);
    const csrf = await newsletterSubscribeHandler(
      newsletterRequest({ email: "owner@example.test" }, null),
    );
    expect(csrf.status).toBe(403);
    expect(newsletterSubscribeSchema.safeParse({ email: "a@b.co" }).success).toBe(
      true,
    );
  });
});
