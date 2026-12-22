import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";

import { isNotFoundError } from "@/shared/api/errors";
import { Button, JsonLd, StatePanel } from "@/shared/components";
import { getServerEnv } from "@/shared/config/env.server";
import { formatClinicDate } from "@/shared/lib/format-date";
import {
  ArticleBody,
  ArticleCard,
  NewsletterForm,
} from "@/features/publishing";
import type { ArticleDetail } from "@/features/publishing";
import { getArticleBySlug } from "@/features/publishing/server";
import { getClinicShellData } from "@/features/clinic-content/server";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  try {
    const result = await getArticleBySlug(slug);
    if (result.kind !== "data") return { title: "Blog article" };
    const article = result.article;
    const seo = article.seo;
    return {
      title: seo?.metaTitle ?? article.title,
      description: seo?.metaDescription ?? article.excerpt ?? undefined,
      alternates: seo?.canonicalPath
        ? { canonical: seo.canonicalPath }
        : undefined,
      robots: seo?.noIndex ? { index: false, follow: false } : undefined,
      openGraph: {
        title: seo?.metaTitle ?? article.title,
        description: seo?.metaDescription ?? article.excerpt ?? undefined,
        type: "article",
        publishedTime: article.publishedAt ?? undefined,
        authors: article.author ? [article.author.displayName] : undefined,
        images: article.coverUrl ? [article.coverUrl] : undefined,
      },
    };
  } catch {
    return { title: "Blog article" };
  }
}

export default async function ArticlePage({
  params,
}: PageProps<"/blog/[slug]">) {
  const { slug } = await params;
  const clinic = await getClinicShellData();

  let article: ArticleDetail;
  try {
    const result = await getArticleBySlug(slug);
    if (result.kind === "redirect") {
      permanentRedirect(`/blog/${encodeURIComponent(result.canonicalSlug)}`);
    }
    article = result.article;
  } catch (error) {
    if (isNotFoundError(error)) notFound();
    return (
      <div className="container-clinic py-12 sm:py-16">
        <StatePanel
          title="This article is temporarily unavailable"
          description="Please call the clinic with any pet care question, or try again shortly."
          phone={clinic.phone}
          phoneHref={clinic.phoneHref}
          action={
            <Button asChild variant="primary">
              <Link href="/blog">Back to the blog</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const env = getServerEnv();
  const baseUrl = env.APP_ORIGIN.replace(/\/+$/, "");
  const articleUrl = `${baseUrl}/blog/${article.slug}`;
  const published = formatClinicDate(article.publishedAt ?? article.createdAt);
  const imageUrl = article.coverUrl ?? article.images.find((image) => image.url)?.url ?? null;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: article.title,
    description: article.excerpt ?? undefined,
    datePublished: article.publishedAt ?? undefined,
    dateModified: article.updatedAt,
    mainEntityOfPage: articleUrl,
    url: articleUrl,
    ...(imageUrl ? { image: imageUrl } : {}),
    author: article.author
      ? {
          "@type": "Person",
          name: article.author.displayName,
          jobTitle: article.author.title,
        }
      : undefined,
    publisher: {
      "@type": "Organization",
      name: clinic.name,
    },
  };

  return (
    <article className="container-clinic max-w-5xl space-y-8 py-10 sm:py-14">
      <JsonLd data={jsonLd} />

      <nav aria-label="Breadcrumb" className="text-sm text-text-secondary">
        <Link href="/" className="hover:text-text-primary hover:underline">
          Home
        </Link>{" "}
        /{" "}
        <Link href="/blog" className="hover:text-text-primary hover:underline">
          Blog
        </Link>
        {article.category ? (
          <>
            {" "}
            /{" "}
            <Link
              href={`/blog/category/${article.category.slug}`}
              className="hover:text-text-primary hover:underline"
            >
              {article.category.name}
            </Link>
          </>
        ) : null}{" "}
        / <span className="text-text-primary">{article.title}</span>
      </nav>

      <header className="mx-auto max-w-3xl space-y-4">
        {article.category ? (
          <Link
            href={`/blog/category/${article.category.slug}`}
            className="text-xs font-semibold uppercase tracking-wide text-sage-700 hover:underline dark:text-sage-300"
          >
            {article.category.name}
          </Link>
        ) : null}
        <h1 className="font-serif text-3xl font-semibold leading-tight tracking-tight text-text-primary sm:text-4xl">
          {article.title}
        </h1>
        {article.excerpt ? (
          <p className="text-lg text-text-secondary">{article.excerpt}</p>
        ) : null}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-secondary">
          {article.author ? (
            <span className="font-semibold text-text-primary">
              {article.author.displayName}
            </span>
          ) : null}
          {article.author ? (
            <span className="rounded-full bg-sage-50 px-2.5 py-0.5 text-xs font-medium text-sage-700 dark:bg-sage-900/40 dark:text-sage-300">
              {article.author.title}
            </span>
          ) : null}
          <span>Published {published}</span>
        </div>
      </header>

      {article.coverUrl ? (
        <figure className="mx-auto max-w-4xl">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={article.coverUrl}
            alt={article.title}
            className="h-auto w-full rounded-xl border border-border-primary object-cover"
          />
        </figure>
      ) : null}

      <div className="mx-auto max-w-3xl space-y-6">
        <ArticleBody content={article.bodyMd} />

        {article.images.length > 0 ? (
          <div className="space-y-4">
            {article.images
              .filter((image) => image.url && image.role !== "cover")
              .map((image) => (
                <figure key={image.id} className="space-y-1.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={image.url ?? ""}
                    alt={image.decorative ? "" : image.altText ?? ""}
                    className="h-auto w-full rounded-lg border border-border-primary"
                  />
                  {image.caption ? (
                    <figcaption className="text-sm text-text-secondary">
                      {image.caption}
                    </figcaption>
                  ) : null}
                </figure>
              ))}
          </div>
        ) : null}

        {article.tags.length > 0 ? (
          <ul className="flex flex-wrap gap-2 border-t border-border-primary pt-5">
            {article.tags.map((tag) => (
              <li key={tag.id}>
                <Link
                  href={`/blog/tag/${tag.slug}`}
                  className="inline-flex min-h-9 items-center rounded-full bg-bg-secondary px-3 text-sm text-text-secondary hover:text-text-primary"
                >
                  #{tag.name}
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="mx-auto max-w-3xl">
        <NewsletterForm
          source="article"
          phone={clinic.phone}
          phoneHref={clinic.phoneHref}
        />
      </div>

      {article.related.length > 0 ? (
        <section
          aria-labelledby="related-heading"
          className="mx-auto max-w-4xl space-y-4 border-t border-border-primary pt-8"
        >
          <h2
            id="related-heading"
            className="text-2xl font-semibold tracking-tight text-text-primary"
          >
            You might also like
          </h2>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {article.related.slice(0, 3).map((related) => (
              <ArticleCard key={related.id} article={related} />
            ))}
          </div>
        </section>
      ) : null}
    </article>
  );
}
