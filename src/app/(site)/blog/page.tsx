import type { Metadata } from "next";
import Link from "next/link";

import {
  ArticleCard,
  CategoryChips,
  NewsletterForm,
} from "@/features/publishing";
import type {
  ArticleSummary,
  BlogCategory,
  BlogTag,
} from "@/features/publishing";
import {
  getArticles,
  getCategories,
  getTags,
} from "@/features/publishing/server";
import { getClinicShellData } from "@/features/clinic-content/server";
import { StatePanel } from "@/shared/components";

export const metadata: Metadata = {
  title: "Blog",
  description:
    "Practical pet care advice from the veterinarians and nurses at Ruby Veterinary Clinic.",
};

export const revalidate = 60;

export default async function BlogPage() {
  const clinic = await getClinicShellData();
  const [articlesResult, categoriesResult, tagsResult] = await Promise.all([
    getArticles().then(
      (data): { ok: true; data: ArticleSummary[] } => ({ ok: true, data }),
      () => ({ ok: false as const, data: [] }),
    ),
    getCategories().then(
      (data): { ok: true; data: BlogCategory[] } => ({ ok: true, data }),
      () => ({ ok: false as const, data: [] }),
    ),
    getTags().then(
      (data): { ok: true; data: BlogTag[] } => ({ ok: true, data }),
      () => ({ ok: false as const, data: [] }),
    ),
  ]);

  if (!articlesResult.ok) {
    return (
      <div className="container-clinic py-12 sm:py-16">
        <StatePanel
          title="The clinic blog is temporarily unavailable"
          description="Please call the clinic with any pet care question, or try again shortly."
          phone={clinic.phone}
          phoneHref={clinic.phoneHref}
        />
      </div>
    );
  }

  const articles = articlesResult.data;
  const categories = categoriesResult.data;
  const tags = tagsResult.data;
  const [featured, ...rest] = articles;

  return (
    <div className="container-clinic space-y-8 py-10 sm:py-14">
      <div className="space-y-2">
        <nav aria-label="Breadcrumb" className="text-sm text-text-secondary">
          <Link href="/" className="hover:text-text-primary hover:underline">
            Home
          </Link>{" "}
          / <span className="text-text-primary">Blog</span>
        </nav>
        <div className="rounded-xl bg-bg-warm px-6 py-8 sm:px-8">
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-text-primary sm:text-4xl">
            Pet care advice from our clinic
          </h1>
          <p className="mt-2 max-w-2xl text-lg text-text-secondary">
            Written by our veterinarians and vet nurses - practical, local, and
            plain-spoken.
          </p>
        </div>
      </div>

      {categories.length > 0 ? <CategoryChips categories={categories} /> : null}

      {articles.length === 0 ? (
        <StatePanel
          title="New articles are on the way"
          description="Call the clinic with any pet care question and our team will be glad to help."
          phone={clinic.phone}
          phoneHref={clinic.phoneHref}
        />
      ) : (
        <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
          <div className="space-y-6">
            {featured ? <ArticleCard article={featured} featured /> : null}
            {rest.length > 0 ? (
              <div className="grid gap-6 md:grid-cols-2">
                {rest.map((article) => (
                  <ArticleCard key={article.id} article={article} />
                ))}
              </div>
            ) : null}
          </div>

          <aside className="space-y-6">
            <NewsletterForm
              source="blog"
              phone={clinic.phone}
              phoneHref={clinic.phoneHref}
            />
            {categories.length > 0 ? (
              <div className="rounded-xl border border-border-primary bg-bg-elevated p-5">
                <h2 className="text-lg font-semibold text-text-primary">
                  Categories
                </h2>
                <ul className="mt-3 space-y-1.5 text-sm">
                  {categories.map((category) => (
                    <li key={category.id}>
                      <Link
                        href={`/blog/category/${category.slug}`}
                        className="inline-flex min-h-9 items-center text-brand underline-offset-4 hover:underline"
                      >
                        {category.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {tags.length > 0 ? (
              <div className="rounded-xl border border-border-primary bg-bg-elevated p-5">
                <h2 className="text-lg font-semibold text-text-primary">
                  Tags
                </h2>
                <ul className="mt-3 flex flex-wrap gap-2 text-sm">
                  {tags.map((tag) => (
                    <li key={tag.id}>
                      <Link
                        href={`/blog/tag/${tag.slug}`}
                        className="inline-flex min-h-9 items-center rounded-full bg-bg-secondary px-3 text-text-secondary hover:text-text-primary"
                      >
                        #{tag.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </aside>
        </div>
      )}
    </div>
  );
}
