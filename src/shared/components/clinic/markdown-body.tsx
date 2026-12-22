import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

import { cn } from "@/shared/utils/cn";

export interface MarkdownBodyProps {
  /** Markdown returned by the API. Raw HTML is intentionally not rendered. */
  content: string;
  className?: string;
}

const components: Components = {
  a: ({ href, children, ...props }) => (
    <a
      href={href}
      className="font-medium text-brand underline underline-offset-4 hover:text-ruby-600 dark:hover:text-ruby-400"
      {...props}
    >
      {children}
    </a>
  ),
  img: ({ alt, src, ...props }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={typeof src === "string" ? src : undefined}
      alt={alt ?? ""}
      loading="lazy"
      className="my-6 h-auto w-full rounded-lg border border-border-primary"
      {...props}
    />
  ),
  table: ({ children }) => (
    <div className="my-5 overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">{children}</table>
    </div>
  ),
};

/**
 * Safe markdown renderer for clinic content, service descriptions, staff bios
 * and article bodies. Uses Merriweather for editorial prose and the shared
 * design tokens for headings, lists and callouts.
 */
export function MarkdownBody({ content, className }: MarkdownBodyProps) {
  return (
    <div className={cn("rv-prose font-serif", className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {content}
      </ReactMarkdown>
    </div>
  );
}
