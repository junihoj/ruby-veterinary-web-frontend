import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { isNotFoundError } from "@/shared/api/errors";
import { Button, StatePanel } from "@/shared/components";
import { ArticleCard, NewsletterForm } from "@/features/publishing";
import { getArticles, getTags } from "@/features/publishing/server";
import { getClinicShellData } from "@/features/clinic-content/server";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: PageProps<"/blog/tag/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  try {
    const tags = await getTags();
    const tag = tags.find((item) => item.slug === slug);
    if (!tag) return { title: "Blog tag" };
    return {
      title: `Articles tagged ${tag.name} - Blog`,
    };
  } catch {
    return { title: "Blog tag" };
  }
}

export default async function BlogTagPage({
  params,
}: PageProps<"/blog/tag/[slug]">) {
  const { slug } = await params;
  const clinic = await getClinicShellData();

  let tags;
  try {
    tags = await getTags();
  } catch {
    return (
      <div className="container-clinic py-12 sm:py-16">
        <StatePanel
          title="This blog tag is temporarily unavailable"
          description="Please call the clinic with any pet care question, or try again shortly."
          phone={clinic.phone}
          phoneHref={clinic.phoneHref}
        />
      </div>
    );
  }
  const tag = tags.find((item) => item.slug === slug);
  if (!tag) notFound();

  let articles;
  try {
    articles = await getArticles({ tag: slug });
  } catch (error) {
    if (isNotFoundError(error)) notFound();
    return (
      <div className="container-clinic py-12 sm:py-16">
        <StatePanel
          title="This blog tag is temporarily unavailable"
          description="Please call the clinic with any pet care question, or try again shortly."
          phone={clinic.phone}
          phoneHref={clinic.phoneHref}
        />
      </div>
    );
  }

  const otherTags = tags.filter((item) => item.slug !== slug);

  return (
    <div className="container-clinic space-y-8 py-10 sm:py-14">
      <nav aria-label="Breadcrumb" className="text-sm text-text-secondary">
        <Link href="/" className="hover:text-text-primary hover:underline">
          Home
        </Link>{" "}
        /{" "}
        <Link href="/blog" className="hover:text-text-primary hover:underline">
          Blog
        </Link>{" "}
        / <span className="text-text-primary">Tags / {tag.name}</span>
      </nav>

      <div className="space-y-3">
        <span className="inline-flex rounded-full bg-sage-50 px-3 py-1 text-base font-medium text-sage-700 dark:bg-sage-900/40 dark:text-sage-300">
          #{tag.name}
        </span>
        <h1 className="text-3xl font-semibold tracking-tight text-text-primary sm:text-4xl">
          Articles tagged &lsquo;{tag.name}&rsquo;
        </h1>
        <p className="text-sm text-text-secondary">
          {articles.length} {articles.length === 1 ? "article" : "articles"}
        </p>
      </div>

      {otherTags.length > 0 ? (
        <nav aria-label="Related tags">
          <ul className="flex flex-wrap gap-2">
            {otherTags.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/blog/tag/${item.slug}`}
                  className="inline-flex min-h-11 items-center rounded-full bg-bg-secondary px-4 text-sm text-text-secondary hover:text-text-primary"
                >
                  #{item.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}

      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          {articles.length === 0 ? (
            <StatePanel
              title="No articles with this tag yet"
              description={`Try a category instead, or call us on ${clinic.phone} with any pet care question.`}
              phone={clinic.phone}
              phoneHref={clinic.phoneHref}
              action={
                <Button asChild variant="primary">
                  <Link href="/blog">Browse all articles</Link>
                </Button>
              }
            />
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              {articles.map((article) => (
                <ArticleCard key={article.id} article={article} />
              ))}
            </div>
          )}
        </div>
        <aside>
          <NewsletterForm
            source="blog-tag"
            phone={clinic.phone}
            phoneHref={clinic.phoneHref}
          />
        </aside>
      </div>
    </div>
  );
}
