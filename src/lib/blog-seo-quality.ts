export type BlogSeoQualityStatus = "good" | "needs_improvement" | "poor" | "missing";
export type BlogSeoQualityIssueSeverity = "success" | "info" | "warning" | "error";

export type BlogSeoQualityIssue = {
  key: string;
  severity: BlogSeoQualityIssueSeverity;
  message: string;
  suggestion?: string;
};

export type BlogSeoQualityInput = {
  locale: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  seoTitle: string;
  focusKeyword: string;
  metaDescription: string;
  ogImageUrl?: string;
  coverImageUrl?: string;
  defaultOgImage?: string;
  tags: string[];
};

export type BlogSeoQualityResult = {
  locale: string;
  score: number;
  status: BlogSeoQualityStatus;
  issues: BlogSeoQualityIssue[];
  summary: {
    hasTitle: boolean;
    hasSlug: boolean;
    hasExcerpt: boolean;
    hasContent: boolean;
    hasSeoTitle: boolean;
    hasFocusKeyword: boolean;
    hasMetaDescription: boolean;
    hasEffectiveOgImage: boolean;
    effectiveOgImageSource: "manual" | "cover" | "site_default" | "none";
    hasTags: boolean;
    h2Count: number;
    h3Count: number;
    imageCount: number;
    imagesMissingAlt: number;
    internalLinkCount: number;
    externalLinkCount: number;
  };
};

function charLength(value: string) {
  return Array.from(value.trim()).length;
}

function stripMarkdown(value: string) {
  return value
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*(?:>|[-+*]|\d+\.)\s+/gm, "")
    .replace(/[*_~`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeForKeyword(value: string) {
  return value.toLocaleLowerCase().replace(/[\s_-]+/g, "");
}

function includesKeyword(value: string, keyword: string) {
  const key = keyword.trim();
  if (!key) return false;
  return normalizeForKeyword(value).includes(normalizeForKeyword(key));
}

function addIssue(issues: BlogSeoQualityIssue[], issue: BlogSeoQualityIssue) {
  issues.push(issue);
}

function parseImages(content: string) {
  return Array.from(content.matchAll(/!\[([^\]]*)\]\(([^)\s]+)[^)]*\)/g)).map((match) => ({
    alt: match[1]?.trim() ?? "",
    url: match[2]?.trim() ?? ""
  }));
}

function parseLinks(content: string) {
  return Array.from(content.matchAll(/(?<!!)\[([^\]]*)\]\(([^)\s]*)[^)]*\)/g)).map((match) => ({
    text: match[1]?.trim() ?? "",
    url: match[2]?.trim() ?? ""
  }));
}

function statusFromScore(score: number, hasBasics: boolean): BlogSeoQualityStatus {
  if (!hasBasics || score === 0) return "missing";
  if (score >= 80) return "good";
  if (score >= 50) return "needs_improvement";
  return "poor";
}

export function analyzeBlogSeoQuality(input: BlogSeoQualityInput): BlogSeoQualityResult {
  const issues: BlogSeoQualityIssue[] = [];
  let score = 0;
  const title = input.title.trim();
  const slug = input.slug.trim();
  const excerpt = input.excerpt.trim();
  const content = input.content.trim();
  const seoTitle = input.seoTitle.trim();
  const focusKeyword = input.focusKeyword.trim();
  const metaDescription = input.metaDescription.trim();
  const manualOgImage = input.ogImageUrl?.trim() || "";
  const coverImage = input.coverImageUrl?.trim() || "";
  const defaultOgImage = input.defaultOgImage?.trim() || "";
  const effectiveOgImageSource: BlogSeoQualityResult["summary"]["effectiveOgImageSource"] = manualOgImage
    ? "manual"
    : coverImage
      ? "cover"
      : defaultOgImage
        ? "site_default"
        : "none";
  const plainContent = stripMarkdown(content);
  const opening = plainContent.slice(0, 200);
  const h1Count = (content.match(/^#\s+.+$/gm) ?? []).length;
  const h2Count = (content.match(/^##\s+.+$/gm) ?? []).length;
  const h3Count = (content.match(/^###\s+.+$/gm) ?? []).length;
  const headingText = (content.match(/^#{2,3}\s+.+$/gm) ?? []).join(" ");
  const images = parseImages(content);
  const links = parseLinks(content);
  const dangerousLinks = links.filter((link) => /^(javascript|data):/i.test(link.url));
  const emptyLinks = links.filter((link) => !link.url);
  const internalLinks = links.filter((link) => link.url.startsWith("/"));
  const externalLinks = links.filter((link) => /^https?:\/\//i.test(link.url) && !link.url.startsWith("/"));
  const missingAltImages = images.filter((image) => !image.alt);

  if (title) score += 10;
  else addIssue(issues, { key: "missing_title", severity: "error", message: "Missing title.", suggestion: "Add a clear localized title for this language version." });

  if (slug && /^[a-z0-9-]+$/.test(slug) && !/[/?#&]/.test(slug)) score += 10;
  else addIssue(issues, { key: "invalid_slug", severity: slug ? "warning" : "error", message: slug ? "Slug may be invalid." : "Missing slug.", suggestion: "Use a lowercase, hyphen-separated slug without / ? # &." });

  if (excerpt) score += 5;
  else addIssue(issues, { key: "missing_excerpt", severity: "info", message: "Missing excerpt.", suggestion: "Add a short summary for listings and social previews." });

  if (content && charLength(plainContent) >= 300) score += 15;
  else if (content) {
    score += 7;
    addIssue(issues, { key: "short_content", severity: "warning", message: "Content looks short.", suggestion: "Consider adding more useful detail, examples, or sections." });
  } else addIssue(issues, { key: "missing_content", severity: "error", message: "Missing content.", suggestion: "Add Markdown content for this language version." });

  if (seoTitle) score += 10;
  else addIssue(issues, { key: "missing_seo_title", severity: "warning", message: "Missing SEO title.", suggestion: "Add a concise SEO title for this language version." });

  if (focusKeyword) score += 10;
  else addIssue(issues, { key: "missing_focus_keyword", severity: "warning", message: "Missing focus keyword.", suggestion: "Add one primary localized focus keyword for this article." });

  if (metaDescription) score += 10;
  else addIssue(issues, { key: "missing_meta_description", severity: "warning", message: "Missing meta description.", suggestion: "Add a natural meta description for search snippets." });

  if (effectiveOgImageSource === "cover") {
    addIssue(issues, { key: "og_image_cover_fallback", severity: "info", message: "Using cover image as OG image fallback.", suggestion: "You can leave OG Image URL empty when the cover image is suitable for sharing." });
  } else if (effectiveOgImageSource === "site_default") {
    addIssue(issues, { key: "og_image_site_default_fallback", severity: "info", message: "Using site default OG image fallback.", suggestion: "Add a cover image or custom OG image for a more specific social preview." });
  } else if (effectiveOgImageSource === "none") {
    addIssue(issues, { key: "missing_og_image", severity: "warning", message: "No OG image fallback found.", suggestion: "Upload a cover image, set a custom OG Image URL, or configure a site default OG image." });
  }

  if (input.tags.length) score += 5;
  else addIssue(issues, { key: "missing_tags", severity: "info", message: "No tags selected.", suggestion: "Add relevant tags to improve navigation and archive discovery." });

  if (h2Count > 0 && h1Count === 0 && countFenceMarkers(content) % 2 === 0) score += 10;
  if (!h2Count) addIssue(issues, { key: "missing_h2", severity: "warning", message: "No H2 headings found.", suggestion: "Use H2 headings to structure the article." });
  if (!h3Count) addIssue(issues, { key: "missing_h3", severity: "info", message: "No H3 headings found.", suggestion: "Use H3 headings for deeper subsections when helpful." });
  if (h1Count) addIssue(issues, { key: "content_h1", severity: "warning", message: "Content contains an H1 heading.", suggestion: "The page title is usually the H1; use H2/H3 inside the article body." });
  if (countFenceMarkers(content) % 2 !== 0) addIssue(issues, { key: "unclosed_code_fence", severity: "error", message: "Fenced code block may be unclosed.", suggestion: "Check that every ``` code fence has a closing fence." });

  let keywordScore = 0;
  if (focusKeyword) {
    const checks = [
      ["keyword_title", title, "Focus keyword is not found in the title.", "Consider including the focus keyword naturally in the title."],
      ["keyword_seo_title", seoTitle, "Focus keyword is not found in the SEO title.", "Consider including the focus keyword naturally in the SEO title."],
      ["keyword_meta", metaDescription, "Focus keyword is not found in the meta description.", "Use it naturally in the meta description if appropriate."],
      ["keyword_slug", slug, "Focus keyword is not found in the slug.", "A related keyword in the slug can help search clarity."],
      ["keyword_opening", opening, "Focus keyword is not found near the beginning of the content.", "Consider using it naturally in the opening paragraph."],
      ["keyword_headings", headingText, "Focus keyword is not found in H2/H3 headings.", "Use it in a heading if it reads naturally."]
    ] as const;
    for (const [key, value, message, suggestion] of checks) {
      if (includesKeyword(value, focusKeyword)) keywordScore += 1;
      else addIssue(issues, { key, severity: "warning", message, suggestion });
    }
    score += Math.round(keywordScore / checks.length * 10);
  }

  if (!images.length || missingAltImages.length === 0) score += 2;
  if (images.some((image) => image.alt && charLength(image.alt) < 3)) {
    addIssue(issues, { key: "short_image_alt", severity: "info", message: "Some image alt text looks very short.", suggestion: "Use descriptive alt text for accessibility and image SEO." });
  }
  if (missingAltImages.length) {
    addIssue(issues, { key: "missing_image_alt", severity: "warning", message: "Some images are missing alt text.", suggestion: "Add descriptive alt text for better accessibility and image SEO." });
  }
  if (internalLinks.length) score += 2;
  else addIssue(issues, { key: "missing_internal_links", severity: "info", message: "No internal links found.", suggestion: "Consider adding 1-3 relevant internal links to related products, pages, or blog posts." });
  if (!dangerousLinks.length && !emptyLinks.length) score += 1;
  dangerousLinks.forEach((link) => addIssue(issues, { key: `dangerous_link_${link.url}`, severity: "error", message: `Dangerous link found: ${link.url}`, suggestion: "Remove javascript: or data: links from Markdown content." }));
  if (emptyLinks.length) addIssue(issues, { key: "empty_links", severity: "warning", message: "Some Markdown links have empty URLs.", suggestion: "Fill in or remove empty links." });

  const seoTitleLength = charLength(seoTitle);
  if (seoTitle && seoTitleLength < 20) addIssue(issues, { key: "short_seo_title", severity: "warning", message: "SEO title looks short.", suggestion: "Aim for a concise but descriptive SEO title." });
  if (seoTitleLength > 80) addIssue(issues, { key: "long_seo_title", severity: "warning", message: "SEO title looks long.", suggestion: "Consider keeping it under about 70-80 characters." });
  const metaLength = charLength(metaDescription);
  if (metaDescription && metaLength < 80) addIssue(issues, { key: "short_meta_description", severity: "warning", message: "Meta description looks short.", suggestion: "Add a natural 100-180 character summary." });
  if (metaLength > 220) addIssue(issues, { key: "long_meta_description", severity: "warning", message: "Meta description looks long.", suggestion: "Shorten it so search snippets stay focused." });
  if (charLength(slug) > 90) addIssue(issues, { key: "long_slug", severity: "warning", message: "Slug looks long.", suggestion: "Use a shorter, focused slug." });
  if (charLength(excerpt) > 300) addIssue(issues, { key: "long_excerpt", severity: "info", message: "Excerpt looks long.", suggestion: "Keep excerpts short for list pages." });

  score = Math.max(0, Math.min(100, score));
  const hasBasics = Boolean(title || content || slug);

  return {
    locale: input.locale,
    score,
    status: statusFromScore(score, hasBasics),
    issues,
    summary: {
      hasTitle: Boolean(title),
      hasSlug: Boolean(slug),
      hasExcerpt: Boolean(excerpt),
      hasContent: Boolean(content),
      hasSeoTitle: Boolean(seoTitle),
      hasFocusKeyword: Boolean(focusKeyword),
      hasMetaDescription: Boolean(metaDescription),
      hasEffectiveOgImage: effectiveOgImageSource !== "none",
      effectiveOgImageSource,
      hasTags: input.tags.length > 0,
      h2Count,
      h3Count,
      imageCount: images.length,
      imagesMissingAlt: missingAltImages.length,
      internalLinkCount: internalLinks.length,
      externalLinkCount: externalLinks.length
    }
  };
}

function countFenceMarkers(content: string) {
  return content.match(/```/g)?.length ?? 0;
}
