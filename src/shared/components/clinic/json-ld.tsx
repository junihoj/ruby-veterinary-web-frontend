export interface JsonLdProps {
  data: Record<string, unknown>;
}

/**
 * Serializes structured data for search engines. `<` is escaped so a content
 * string can never close the script tag early.
 */
export function JsonLd({ data }: JsonLdProps) {
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return (
    <script
      type="application/ld+json"
      // JSON-LD is static metadata derived from already-rendered content.
      dangerouslySetInnerHTML={{ __html: json }}
    />
  );
}
