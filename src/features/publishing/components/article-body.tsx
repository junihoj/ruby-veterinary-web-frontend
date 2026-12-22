import { MarkdownBody, type MarkdownBodyProps } from "@/shared/components";

export type ArticleBodyProps = MarkdownBodyProps;

/** Article body uses the shared safe markdown renderer (Merriweather prose). */
export function ArticleBody({ content, className }: ArticleBodyProps) {
  return <MarkdownBody content={content} className={className} />;
}
