import "server-only";

import { unstable_noStore as noStore } from "next/cache";
import type { Locale } from "@/i18n/routing";
import { routing } from "@/i18n/routing";
import { prisma } from "@/lib/prisma";
import {
  defaultBlogSettings,
  normalizeBlogEditorLocale,
  type BlogSeoSettings,
  type BlogSettings
} from "@/lib/blog-settings-types";

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function boolean(value: unknown, fallback: boolean) {
  return typeof value === "boolean" ? value : fallback;
}

function stringArray(value: unknown) {
  return Array.isArray(value)
    ? Array.from(new Set(value.filter((item): item is string => typeof item === "string").map((item) => item.trim()).filter(Boolean))).slice(0, 12)
    : [];
}

function normalizeSeo(value: unknown, fallback: BlogSeoSettings): BlogSeoSettings {
  const source = record(value);
  return {
    title: text(source.title) || fallback.title,
    focusKeyword: text(source.focusKeyword),
    metaDescription: text(source.metaDescription),
    ogTitle: text(source.ogTitle),
    ogDescription: text(source.ogDescription),
    ogImage: text(source.ogImage)
  };
}

export function normalizeBlogSettings(value: unknown): BlogSettings {
  const source = record(value);
  const seo = record(source.seo);
  const listing = record(source.listing);
  const defaults = record(source.defaults);
  const display = record(source.display);
  const intro = record(display.intro);
  const share = record(source.share);
  const sharePlatforms = record(share.platforms);
  const relatedPosts = record(source.relatedPosts);
  const featuredPosts = record(source.featuredPosts);
  const editing = record(source.editing);
  const postsPerPage = Number(listing.postsPerPage);
  const showReadingTime = boolean(listing.showReadingTime, defaultBlogSettings.listing.showReadingTime)
    && boolean(display.showReadingTime, defaultBlogSettings.display.showReadingTime);
  const showTags = boolean(listing.showTags, defaultBlogSettings.listing.showTags)
    && boolean(display.showTags, defaultBlogSettings.display.showTags);

  return {
    seo: Object.fromEntries(routing.locales.map((locale) => [
      locale,
      normalizeSeo(seo[locale], defaultBlogSettings.seo[locale])
    ])) as BlogSettings["seo"],
    listing: {
      postsPerPage: Number.isInteger(postsPerPage) ? Math.min(60, Math.max(1, postsPerPage)) : defaultBlogSettings.listing.postsPerPage,
      showExcerpt: boolean(listing.showExcerpt, defaultBlogSettings.listing.showExcerpt),
      showCoverImage: boolean(listing.showCoverImage, defaultBlogSettings.listing.showCoverImage),
      showPublishedAt: boolean(listing.showPublishedAt, defaultBlogSettings.listing.showPublishedAt),
      showReadingTime,
      showTags
    },
    defaults: {
      defaultCoverImage: text(defaults.defaultCoverImage),
      defaultAuthorName: text(defaults.defaultAuthorName),
      defaultPostStatus: "draft"
    },
    display: {
      showIntro: boolean(display.showIntro, defaultBlogSettings.display.showIntro),
      intro: {
        title: text(intro.title) || defaultBlogSettings.display.intro.title,
        subtitle: text(intro.subtitle) || defaultBlogSettings.display.intro.subtitle,
        description: text(intro.description)
      },
      showTableOfContents: boolean(display.showTableOfContents, defaultBlogSettings.display.showTableOfContents),
      showReadingTime,
      showTags
    },
    share: {
      enabled: boolean(share.enabled, defaultBlogSettings.share.enabled),
      platforms: {
        facebook: boolean(sharePlatforms.facebook, defaultBlogSettings.share.platforms.facebook),
        x: boolean(sharePlatforms.x, defaultBlogSettings.share.platforms.x),
        linkedin: boolean(sharePlatforms.linkedin, defaultBlogSettings.share.platforms.linkedin),
        whatsapp: boolean(sharePlatforms.whatsapp, defaultBlogSettings.share.platforms.whatsapp),
        telegram: boolean(sharePlatforms.telegram, defaultBlogSettings.share.platforms.telegram),
        copyLink: boolean(sharePlatforms.copyLink, defaultBlogSettings.share.platforms.copyLink)
      }
    },
    relatedPosts: {
      enabled: boolean(relatedPosts.enabled, defaultBlogSettings.relatedPosts.enabled),
      count: Number.isInteger(Number(relatedPosts.count))
        ? Math.min(12, Math.max(1, Number(relatedPosts.count)))
        : defaultBlogSettings.relatedPosts.count,
      showBySameTags: boolean(relatedPosts.showBySameTags, defaultBlogSettings.relatedPosts.showBySameTags),
      showBySameCategory: boolean(relatedPosts.showBySameCategory, defaultBlogSettings.relatedPosts.showBySameCategory)
    },
    featuredPosts: {
      enabled: boolean(featuredPosts.enabled, defaultBlogSettings.featuredPosts.enabled),
      title: text(featuredPosts.title) || defaultBlogSettings.featuredPosts.title,
      maxItems: Number.isInteger(Number(featuredPosts.maxItems))
        ? Math.min(12, Math.max(1, Number(featuredPosts.maxItems)))
        : defaultBlogSettings.featuredPosts.maxItems,
      excludeFromLatest: boolean(featuredPosts.excludeFromLatest, defaultBlogSettings.featuredPosts.excludeFromLatest),
      postIds: stringArray(featuredPosts.postIds)
    },
    editing: {
      defaultEditorLocale: normalizeBlogEditorLocale(editing.defaultEditorLocale)
    }
  };
}

export async function getBlogSettings() {
  noStore();
  try {
    const setting = await prisma.systemSetting.findUnique({ where: { key: "blog_settings" }, select: { value: true } });
    return normalizeBlogSettings(setting?.value);
  } catch {
    return defaultBlogSettings;
  }
}

export function getBlogSeoForLocale(settings: BlogSettings, locale: Locale) {
  const candidates = Array.from(new Set([locale, "en", "zh", ...routing.locales])).map((candidate) => settings.seo[candidate as Locale]);
  const fallback = defaultBlogSettings.seo[locale] || defaultBlogSettings.seo.en;
  const pick = (field: keyof BlogSeoSettings) => candidates.find((item) => item?.[field])?.[field] || fallback[field];
  return {
    title: pick("title"),
    focusKeyword: pick("focusKeyword"),
    metaDescription: pick("metaDescription"),
    ogTitle: pick("ogTitle"),
    ogDescription: pick("ogDescription"),
    ogImage: pick("ogImage")
  };
}
