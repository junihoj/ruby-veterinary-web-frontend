"use client";

import { apiFetch } from "@/shared/api/client";

import type {
  NewsletterSubscribeInput,
  NewsletterSubscribeParsed,
} from "./schemas";
import type { NewsletterSubscription } from "./types";

export function subscribeNewsletter(
  input: NewsletterSubscribeInput,
): Promise<NewsletterSubscription> {
  const parsed = input as NewsletterSubscribeParsed;
  return apiFetch<NewsletterSubscription>("/api/newsletter/subscribe", {
    method: "POST",
    json: {
      email: parsed.email,
      ...(parsed.source ? { source: parsed.source } : {}),
    },
  });
}
