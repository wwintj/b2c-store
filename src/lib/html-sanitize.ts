const allowedTags = new Set([
  "a",
  "b",
  "blockquote",
  "br",
  "code",
  "em",
  "h1",
  "h2",
  "h3",
  "h4",
  "li",
  "ol",
  "p",
  "pre",
  "span",
  "strong",
  "table",
  "tbody",
  "td",
  "th",
  "thead",
  "tr",
  "ul"
]);

const allowedAttributes = new Set(["class", "colspan", "href", "rel", "rowspan", "scope", "target", "title"]);

function isSafeHref(value: string) {
  const trimmedValue = value.trim();
  if (
    trimmedValue.startsWith("/") ||
    trimmedValue.startsWith("#") ||
    trimmedValue.startsWith("./") ||
    trimmedValue.startsWith("../")
  ) {
    return true;
  }

  try {
    const url = new URL(trimmedValue);
    return ["http:", "https:", "mailto:", "tel:"].includes(url.protocol);
  } catch {
    return false;
  }
}

function sanitizeAttributes(tag: string, attributes: string) {
  const safeAttributes: string[] = [];
  const attributePattern = /([a-zA-Z][\w:-]*)\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
  let match: RegExpExecArray | null;

  while ((match = attributePattern.exec(attributes))) {
    const name = match[1].toLowerCase();
    const value = match[3] ?? match[4] ?? match[5] ?? "";

    if (name.startsWith("on") || !allowedAttributes.has(name)) {
      continue;
    }

    if (name === "href" && (tag !== "a" || !isSafeHref(value))) {
      continue;
    }

    if ((name === "rel" || name === "target") && tag !== "a") {
      continue;
    }

    safeAttributes.push(`${name}="${value.replace(/"/g, "&quot;")}"`);
  }

  if (tag === "a") {
    const hasRel = safeAttributes.some((item) => item.startsWith("rel="));
    if (!hasRel) {
      safeAttributes.push('rel="noopener noreferrer"');
    }
  }

  return safeAttributes.length ? ` ${safeAttributes.join(" ")}` : "";
}

export function sanitizeHtml(input: string) {
  return input
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<\s*(script|style|iframe|object|embed|form|input|button|meta|link)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
    .replace(/<\s*(script|style|iframe|object|embed|form|input|button|meta|link)[^>]*\/?\s*>/gi, "")
    .replace(/<\/?([a-zA-Z0-9-]+)([^>]*)>/g, (match, rawTag: string, attributes: string) => {
      const tag = rawTag.toLowerCase();
      if (!allowedTags.has(tag)) {
        return "";
      }

      if (match.startsWith("</")) {
        return `</${tag}>`;
      }

      return `<${tag}${sanitizeAttributes(tag, attributes)}>`;
    });
}

export function stripHtml(input: string) {
  return sanitizeHtml(input).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}
