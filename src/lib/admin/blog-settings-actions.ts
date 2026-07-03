"use server";

import { revalidatePath } from "next/cache";
import { routing } from "@/i18n/routing";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { defaultBlogSettings, normalizeBlogEditorLocale, type BlogSettings } from "@/lib/blog-settings-types";
import { prisma } from "@/lib/prisma";

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function checked(formData: FormData, key: string) {
  return formData.get(key) === "on";
}

export async function updateBlogSettings(formData: FormData) {
  await requireSuperAdmin("/admin/blog/settings");
  const requestedPostsPerPage = Number.parseInt(text(formData, "postsPerPage"), 10);
  if (!Number.isInteger(requestedPostsPerPage) || requestedPostsPerPage < 1 || requestedPostsPerPage > 60) {
    return { ok: false as const, message: "每頁文章數量必須介於 1–60。" };
  }
  const requestedRelatedPostsCount = Number.parseInt(text(formData, "relatedPostsCount"), 10);
  if (!Number.isInteger(requestedRelatedPostsCount) || requestedRelatedPostsCount < 1 || requestedRelatedPostsCount > 12) {
    return { ok: false as const, message: "相关文章数量必须介于 1–12。" };
  }
  const requestedFeaturedMaxItems = Number.parseInt(text(formData, "featuredPostsMaxItems"), 10);
  if (!Number.isInteger(requestedFeaturedMaxItems) || requestedFeaturedMaxItems < 1 || requestedFeaturedMaxItems > 12) {
    return { ok: false as const, message: "精选文章数量必须介于 1–12。" };
  }
  const showReadingTime = checked(formData, "showReadingTime");
  const showTags = checked(formData, "showTags");

  const settings: BlogSettings = {
    seo: Object.fromEntries(routing.locales.map((locale) => [locale, {
      title: text(formData, `seoTitle_${locale}`),
      focusKeyword: text(formData, `focusKeyword_${locale}`),
      metaDescription: text(formData, `metaDescription_${locale}`),
      ogTitle: text(formData, `ogTitle_${locale}`),
      ogDescription: text(formData, `ogDescription_${locale}`),
      ogImage: text(formData, `ogImage_${locale}`)
    }])) as BlogSettings["seo"],
    listing: {
      postsPerPage: requestedPostsPerPage,
      showExcerpt: checked(formData, "showExcerpt"),
      showCoverImage: checked(formData, "showCoverImage"),
      showPublishedAt: checked(formData, "showPublishedAt"),
      showReadingTime,
      showTags
    },
    defaults: {
      defaultCoverImage: text(formData, "defaultCoverImage"),
      defaultAuthorName: text(formData, "defaultAuthorName"),
      defaultPostStatus: defaultBlogSettings.defaults.defaultPostStatus
    },
    display: {
      showIntro: checked(formData, "showIntro"),
      intro: {
        title: text(formData, "introTitle") || defaultBlogSettings.display.intro.title,
        subtitle: text(formData, "introSubtitle") || defaultBlogSettings.display.intro.subtitle,
        description: text(formData, "introDescription")
      },
      showTableOfContents: checked(formData, "showTableOfContents"),
      showReadingTime,
      showTags
    },
    share: {
      enabled: checked(formData, "shareEnabled"),
      platforms: {
        facebook: checked(formData, "shareFacebook"),
        x: checked(formData, "shareX"),
        linkedin: checked(formData, "shareLinkedin"),
        whatsapp: checked(formData, "shareWhatsapp"),
        telegram: checked(formData, "shareTelegram"),
        copyLink: checked(formData, "shareCopyLink")
      }
    },
    relatedPosts: {
      enabled: checked(formData, "relatedPostsEnabled"),
      count: requestedRelatedPostsCount,
      showBySameTags: checked(formData, "relatedPostsSameTags"),
      showBySameCategory: checked(formData, "relatedPostsSameCategory")
    },
    featuredPosts: {
      enabled: checked(formData, "featuredPostsEnabled"),
      title: text(formData, "featuredPostsTitle") || defaultBlogSettings.featuredPosts.title,
      maxItems: requestedFeaturedMaxItems,
      excludeFromLatest: checked(formData, "featuredPostsExcludeFromLatest"),
      postIds: Array.from(new Set(formData.getAll("featuredPostIds").map((value) => String(value).trim()).filter(Boolean))).slice(0, 12)
    },
    editing: {
      defaultEditorLocale: normalizeBlogEditorLocale(text(formData, "defaultEditorLocale"))
    }
  };

  try {
    await prisma.systemSetting.upsert({
      where: { key: "blog_settings" },
      update: { value: settings, description: "Blog SEO, listing and display settings." },
      create: { key: "blog_settings", value: settings, description: "Blog SEO, listing and display settings." }
    });
    await writeAuditLog({
      action: "update_blog_settings",
      entityType: "settings",
      entityId: "blog_settings",
      entityLabel: "博客设置",
      after: {
        postsPerPage: settings.listing.postsPerPage,
        completedSeoLocales: routing.locales.filter((locale) => settings.seo[locale].title && settings.seo[locale].metaDescription),
        listing: settings.listing,
        display: settings.display,
        share: settings.share,
        relatedPosts: settings.relatedPosts,
        featuredPosts: settings.featuredPosts,
        editing: settings.editing
      }
    });
    revalidatePath("/admin/blog/settings");
    revalidatePath("/blog");
    routing.locales.forEach((locale) => revalidatePath(`/${locale}/blog`));
    return { ok: true as const, message: "博客设置已保存。" };
  } catch {
    return { ok: false as const, message: "博客设置保存失败，请稍后再试。" };
  }
}
