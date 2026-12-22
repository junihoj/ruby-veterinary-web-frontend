import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Card, CardContent } from "@/shared/components";
import { formatClinicDate } from "@/shared/lib/format-date";
import { cn } from "@/shared/utils/cn";

import type { ArticleSummary } from "../api/types";

export interface ArticleCardProps {
  article: ArticleSummary;
  featured?: boolean;
  className?: string;
}

export function ArticleCard({
  article,
  featured = false,
  className,
}: ArticleCardProps) {
  const coverUrl = article.coverUrl;
  const published = formatClinicDate(article.publishedAt ?? article.createdAt);
  const alt = article.title;

  return (
    <Card
      className={cn(
        "flex h-full flex-col overflow-hidden transition-shadow hover:shadow-md",
        featured && "sm:grid sm:grid-cols-[1.05fr_1fr] sm:items-stretch",
        className,
      )}
    >
      {coverUrl ? (
        <div
          className={cn(
            "aspect-[16/10] overflow-hidden bg-bg-secondary",
            featured && "sm:aspect-auto sm:h-full",
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={coverUrl}
            alt={alt}
            loading="lazy"
            className="h-full w-full object-cover"
          />
        </div>
      ) : null}
      <CardContent
        className={cn(
          "flex flex-1 flex-col gap-3 pt-5",
          featured && "sm:justify-center sm:p-8",
        )}
      >
        <div className="flex flex-wrap items-center gap-2">
          {article.category ? (
            <Link
              href={`/blog/category/${article.category.slug}`}
              className="rounded-full bg-sage-50 px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-sage-700 hover:bg-sage-100 dark:bg-sage-900/40 dark:text-sage-300"
            >
              {article.category.name}
            </Link>
          ) : null}
          <span className="text-xs text-text-secondary">{published}</span>
        </div>
        <h3
          className={cn(
            "font-serif font-semibold leading-snug text-text-primary",
            featured ? "text-2xl sm:text-3xl" : "text-xl",
          )}
        >
          <Link
            href={`/blog/${article.slug}`}
            className="outline-none hover:text-brand focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {article.title}
          </Link>
        </h3>
        {article.excerpt ? (
          <p className="text-sm leading-relaxed text-text-secondary">
            {article.excerpt}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-secondary">
          {article.author ? (
            <span>
              {article.author.displayName}
              {article.author.title ? ` · ${article.author.title}` : ""}
            </span>
          ) : null}
          {article.tags.length > 0 ? (
            <span className="flex flex-wrap gap-1.5">
              {article.tags.map((tag) => (
                <Link
                  key={tag.id}
                  href={`/blog/tag/${tag.slug}`}
                  className="rounded-md bg-bg-secondary px-2 py-0.5 text-text-secondary hover:text-text-primary"
                >
                  #{tag.name}
                </Link>
              ))}
            </span>
          ) : null}
        </div>
        <Link
          href={`/blog/${article.slug}`}
          className="mt-auto inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-brand underline-offset-4 hover:underline"
        >
          Read article <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </CardContent>
    </Card>
  );
}
