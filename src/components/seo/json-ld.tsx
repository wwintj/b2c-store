import { cleanJsonLd, type JsonLdValue } from "@/lib/seo/json-ld";

function escapeJsonForScript(value: JsonLdValue) {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

export function JsonLd({ data }: { data: JsonLdValue }) {
  const cleaned = cleanJsonLd(data);

  if (!cleaned) {
    return null;
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: escapeJsonForScript(cleaned) }}
    />
  );
}
