import "server-only";

import { z } from "zod";

import { AppError } from "@/shared/api/errors";
import {
  publicUpstreamRequest,
  publicUpstreamRequestWithRedirect,
  type PublicResponseMeta,
} from "@/shared/api/server/public-upstream";
import { upstreamRequest } from "@/shared/api/server/upstream";

import type {
  ArticleDetail,
  ArticleSummary,
  BlogCategory,
  BlogTag,
  NewsletterSubscription,
} from "../types";
import type { NewsletterSubscribeParsed } from "../schemas";

async function fetchAllArticles(
  filters: { category?: string; tag?: string } = {},
): Promise<ArticleSummary[]> {
  const items: ArticleSummary[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 20; page += 1) {
    const result = await publicUpstreamRequest<ArticleSummary[]>({
      path: "/articles",
      query: {
        limit: 100,
        ...(filters.category ? { category: filters.category } : {}),
        ...(filters.tag ? { tag: filters.tag } : {}),
        ...(cursor ? { cursor } : {}),
      },
    });
    items.push(...result.data);
    const pagination = result.meta?.pagination;
    if (!pagination?.hasMore || !pagination.cursor) break;
    cursor = pagination.cursor;
  }
  return items;
}

export function fetchArticles(filters: {
  category?: string;
  tag?: string;
} = {}): Promise<ArticleSummary[]> {
  return fetchAllArticles(filters);
}

export async function fetchArticleBySlug(
  slug: string,
): Promise<
  | { kind: "data"; article: ArticleDetail }
  | { kind: "redirect"; canonicalSlug: string }
> {
  const result = await publicUpstreamRequestWithRedirect<ArticleDetail>({
    path: `/articles/${encodeURIComponent(slug)}`,
  });
  if (result.kind === "redirect") {
    return { kind: "redirect", canonicalSlug: result.canonicalSlug };
  }
  return { kind: "data", article: result.data };
}

export async function fetchCategories(): Promise<BlogCategory[]> {
  const result = await publicUpstreamRequest<BlogCategory[]>({
    path: "/categories",
  });
  return result.data;
}

export async function fetchTags(): Promise<BlogTag[]> {
  const result = await publicUpstreamRequest<BlogTag[]>({ path: "/tags" });
  return result.data;
}

export function fetchLatestArticles(limit = 3): Promise<ArticleSummary[]> {
  return publicUpstreamRequest<ArticleSummary[]>({
    path: "/articles",
    query: { limit },
  }).then((result) => result.data);
}

const upstreamNewsletterSchema = z.object({
  email: z.string(),
  status: z.string(),
});

export async function subscribeNewsletterUpstream(
  input: NewsletterSubscribeParsed,
  context: {
    requestId: string;
    clientIp: string | null;
    userAgent: string | null;
  },
): Promise<NewsletterSubscription> {
  const response = await upstreamRequest<unknown>({
    method: "POST",
    path: "/newsletter/subscribe",
    body: {
      email: input.email,
      ...(input.source ? { source: input.source } : {}),
    },
    requestId: context.requestId,
    clientIp: context.clientIp,
    userAgent: context.userAgent,
  });
  const parsed = upstreamNewsletterSchema.safeParse(response);
  if (!parsed.success) {
    throw new AppError({
      code: "UPSTREAM_INVALID_RESPONSE",
      message:
        "The clinic service returned an unexpected response. Please try again shortly.",
      status: 503,
      requestId: context.requestId,
      retryAfter: 2,
    });
  }
  return parsed.data;
}

export type { PublicResponseMeta };
