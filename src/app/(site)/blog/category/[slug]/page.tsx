import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { isNotFoundError } from "@/shared/api/errors";
import { Button, StatePanel } from "@/shared/components";
import {
  ArticleCard,
  CategoryChips,
  NewsletterForm,
} from "@/features/publishing";
import { getArticles, getCategories } from "@/features/publishing/server";
import { getClinicShellData } from "@/features/clinic-content/server";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: PageProps<"/blog/category/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  try {
    const categories = await getCategories();
    const category = categories.find((item) => item.slug === slug);
    if (!category) return { title: "Blog category" };
    return {
      title: `${category.name} - Blog`,
      description: category.description ?? undefined,
    };
  } catch {
    return { title: "Blog category" };
  }
}

export default async function BlogCategoryPage({
  params,
}: PageProps<"/blog/category/[slug]">) {
  const { slug } = await params;
  const clinic = await getClinicShellData();

  let categories;
  try {
    categories = await getCategories();
  } catch {
    return (
      <div className="container-clinic py-12 sm:py-16">
        <StatePanel
          title="This blog category is temporarily unavailable"
          description="Please call the clinic with any pet care question, or try again shortly."
          phone={clinic.phone}
          phoneHref={clinic.phoneHref}
        />
      </div>
    );
  }
  const category = categories.find((item) => item.slug === slug);
  if (!category) notFound();

  let articles;
  try {
    articles = await getArticles({ category: slug });
  } catch (error) {
    if (isNotFoundError(error)) notFound();
    return (
      <div className="container-clinic py-12 sm:py-16">
        <StatePanel
          title="This blog category is temporarily unavailable"
          description="Please call the clinic with any pet care question, or try again shortly."
          phone={clinic.phone}
          phoneHref={clinic.phoneHref}
        />
      </div>
    );
  }

  const otherCategories = categories.filter((item) => item.slug !== slug);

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
        / <span className="text-text-primary">{category.name}</span>
      </nav>

      <div className="rounded-xl bg-bg-warm px-6 py-8 sm:px-8">
        <p className="text-xs font-semibold uppercase tracking-wide text-sage-700 dark:text-sage-300">
          Category
        </p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-text-primary sm:text-4xl">
          {category.name}
        </h1>
        {category.description ? (
          <p className="mt-2 max-w-2xl text-lg text-text-secondary">
            {category.description}
          </p>
        ) : null}
        <p className="mt-2 text-sm text-text-secondary">
          {articles.length} {articles.length === 1 ? "article" : "articles"}
        </p>
      </div>

      <CategoryChips categories={categories} activeSlug={slug} />

      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          {articles.length === 0 ? (
            <StatePanel
              title="No articles in this category yet"
              description={`Browse all clinic articles or call us on ${clinic.phone} with any pet care question.`}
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
        <aside className="space-y-6">
          <NewsletterForm
            source="blog-category"
            phone={clinic.phone}
            phoneHref={clinic.phoneHref}
          />
          {otherCategories.length > 0 ? (
            <div className="rounded-xl border border-border-primary bg-bg-elevated p-5">
              <h2 className="text-lg font-semibold text-text-primary">
                Other categories
              </h2>
              <ul className="mt-3 space-y-1.5 text-sm">
                {otherCategories.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={`/blog/category/${item.slug}`}
                      className="inline-flex min-h-9 items-center text-brand underline-offset-4 hover:underline"
                    >
                      {item.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
