type Schema = Record<string, unknown>;

/** Extra JSON-LD typed in the admin panel; anything that is not valid JSON is skipped. */
function parseCustom(raw?: string): Schema[] {
  if (!raw?.trim()) return [];
  try {
    const value = JSON.parse(raw);
    return (Array.isArray(value) ? value : [value]).filter((v) => v && typeof v === "object");
  } catch {
    return [];
  }
}

/**
 * Structured data for Google: the automatic schema of a page plus any extra schema
 * saved in its SEO section. `<` is escaped so the JSON cannot close the script tag.
 */
export function JsonLd({ data = [], custom }: { data?: Schema | Schema[]; custom?: string }) {
  const items = [...(Array.isArray(data) ? data : [data]), ...parseCustom(custom)];
  return (
    <>
      {items.map((item, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(item).replace(/</g, "\\u003c") }} />
      ))}
    </>
  );
}
