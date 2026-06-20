export type BlogHeading = {
  level: 2 | 3;
  text: string;
};

export type SeoChecklistItem = {
  label: string;
  passed: boolean | null;
};

export function stripMarkdown(content: string) {
  return content
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*(?:>|[-+*]|\d+\.)\s+/gm, "")
    .replace(/[*_~`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function getContentStats(content: string, locale: string) {
  const plainText = stripMarkdown(content);
  const cjkCharacters = plainText.match(/[\u3400-\u9fff\uf900-\ufaff]/g)?.length ?? 0;
  const words = plainText
    .replace(/[\u3400-\u9fff\uf900-\ufaff]/g, " ")
    .match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)?.length ?? 0;
  const count = cjkCharacters + words;
  const minutes = Math.max(1, Math.ceil(cjkCharacters / 450 + words / 220));

  return {
    count,
    countLabel: locale === "zh" ? "字數" : "Words",
    minutes
  };
}

export function extractBlogHeadings(content: string, limit = 15): BlogHeading[] {
  return content
    .split("\n")
    .flatMap((line) => {
      const match = line.match(/^(##|###)\s+(.+?)\s*#*\s*$/);
      if (!match) return [];
      return [{ level: match[1].length as 2 | 3, text: stripMarkdown(match[2]) }];
    })
    .filter((heading) => heading.text)
    .slice(0, limit);
}

export function buildSeoChecklist({
  title,
  slug,
  content,
  seoTitle,
  focusKeyword,
  metaDescription
}: {
  title: string;
  slug: string;
  content: string;
  seoTitle: string;
  focusKeyword: string;
  metaDescription: string;
}): SeoChecklistItem[] {
  const keyword = focusKeyword.trim().toLocaleLowerCase();
  const hasKeyword = Boolean(keyword);
  const containsKeyword = (value: string) => hasKeyword ? value.toLocaleLowerCase().includes(keyword) : null;
  const descriptionLength = Array.from(metaDescription.trim()).length;
  const seoTitleLength = Array.from(seoTitle.trim()).length;
  const opening = stripMarkdown(content).slice(0, 200);

  return [
    { label: "已填寫 Focus Keyword", passed: hasKeyword },
    { label: hasKeyword ? "關鍵詞出現在標題" : "填寫關鍵詞後檢查標題", passed: containsKeyword(title) },
    { label: hasKeyword ? "關鍵詞出現在 Slug" : "填寫關鍵詞後檢查 Slug", passed: containsKeyword(slug) },
    { label: hasKeyword ? "關鍵詞出現在 Meta Description" : "填寫關鍵詞後檢查 Meta Description", passed: containsKeyword(metaDescription) },
    { label: hasKeyword ? "關鍵詞出現在正文前 200 字" : "填寫關鍵詞後檢查正文開頭", passed: containsKeyword(opening) },
    { label: "已填寫 SEO Title", passed: Boolean(seoTitle.trim()) },
    { label: "SEO Title 建議 50–60 字符", passed: seoTitleLength ? seoTitleLength >= 50 && seoTitleLength <= 60 : false },
    { label: "已填寫 Meta Description", passed: Boolean(metaDescription.trim()) },
    { label: "Meta Description 建議 120–160 字符", passed: descriptionLength ? descriptionLength >= 120 && descriptionLength <= 160 : false }
  ];
}
