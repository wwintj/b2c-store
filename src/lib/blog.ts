import { prisma } from "@/lib/prisma";

export const blogPostStatuses = ["draft", "published"] as const;

export type BlogPostStatus = (typeof blogPostStatuses)[number];

export const blogPostStatusLabels: Record<BlogPostStatus, string> = {
  draft: "草稿",
  published: "已發布"
};

export function isBlogPostStatus(value: string): value is BlogPostStatus {
  return blogPostStatuses.includes(value as BlogPostStatus);
}

export function normalizeBlogSlug(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function createBlogSlugFallback() {
  return `post-${Date.now()}`;
}

export function formatBlogDate(date: Date | null, locale = "zh") {
  if (!date) {
    return "未發布";
  }

  const localeMap: Record<string, string> = {
    zh: "zh-CN",
    en: "en-US",
    es: "es-ES",
    fr: "fr-FR",
    ru: "ru-RU",
    ar: "ar-SA"
  };

  return date.toLocaleDateString(localeMap[locale] ?? "zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric"
  });
}

export type BlogContentBlock =
  | {
      type: "paragraph";
      text: string;
    }
  | {
      type: "image";
      alt: string;
      src: string;
    };

const markdownImagePattern = /^!\[([^\]]*)\]\(([^)\s]+)\)$/;

export function renderBlogContentBlocks(content: string, fallbackImageAlt = "文章圖片"): BlogContentBlock[] {
  return content
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map((paragraph) => {
      const imageMatch = paragraph.match(markdownImagePattern);
      if (imageMatch) {
        return {
          type: "image",
          alt: imageMatch[1] || fallbackImageAlt,
          src: imageMatch[2]
        };
      }

      return {
        type: "paragraph",
        text: paragraph
      };
    });
}

export async function getPublishedBlogPosts() {
  return prisma.blogPost.findMany({
    where: {
      status: "published",
      publishedAt: {
        not: null
      }
    },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }]
  });
}

export async function getPublishedBlogPostBySlug(slug: string) {
  return prisma.blogPost.findFirst({
    where: {
      slug,
      status: "published",
      publishedAt: {
        not: null
      }
    }
  });
}
