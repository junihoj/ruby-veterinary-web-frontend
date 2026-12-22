import type { components } from "@/types/api/openapi";

export type ArticleSummary = components["schemas"]["ArticleSummaryResponse"];
export type ArticleDetail = components["schemas"]["ArticleDetailResponse"];
export type ArticleSeo = components["schemas"]["ArticleSeoResponse"];
export type ArticleCategoryRef =
  components["schemas"]["ArticleCategoryRefResponse"];
export type ArticleTagRef = components["schemas"]["ArticleTagRefResponse"];
export type ArticleAuthor = components["schemas"]["ArticleAuthorResponse"];
export type ArticleImage = components["schemas"]["ArticleImageResponse"];
export type BlogCategory = components["schemas"]["CategoryResponse"];
export type BlogTag = components["schemas"]["TagResponse"];
export type NewsletterSubscription =
  components["schemas"]["NewsletterSubscriptionResponse"];
