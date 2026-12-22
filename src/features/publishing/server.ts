import "server-only";

export {
  fetchArticleBySlug as getArticleBySlug,
  fetchArticles as getArticles,
  fetchCategories as getCategories,
  fetchLatestArticles as getLatestArticles,
  fetchTags as getTags,
} from "./api/server/upstream";
export { newsletterSubscribeHandler } from "./api/server/handler";
export type {
  ArticleDetail,
  ArticleSummary,
  BlogCategory,
  BlogTag,
  NewsletterSubscription,
} from "./api/types";
