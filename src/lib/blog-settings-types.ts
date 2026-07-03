import type { Locale } from "@/i18n/routing";
import { routing } from "@/i18n/routing";

export type BlogSeoSettings = {
  title: string;
  focusKeyword: string;
  metaDescription: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
};

export type BlogSettings = {
  seo: Record<Locale, BlogSeoSettings>;
  listing: {
    postsPerPage: number;
    showExcerpt: boolean;
    showCoverImage: boolean;
    showPublishedAt: boolean;
    showReadingTime: boolean;
    showTags: boolean;
  };
  defaults: {
    defaultCoverImage: string;
    defaultAuthorName: string;
    defaultPostStatus: "draft";
  };
  display: {
    showIntro: boolean;
    intro: {
      title: string;
      subtitle: string;
      description: string;
    };
    showTableOfContents: boolean;
    showReadingTime: boolean;
    showTags: boolean;
  };
  share: {
    enabled: boolean;
    platforms: {
      facebook: boolean;
      x: boolean;
      linkedin: boolean;
      whatsapp: boolean;
      telegram: boolean;
      copyLink: boolean;
    };
  };
  relatedPosts: {
    enabled: boolean;
    count: number;
    showBySameTags: boolean;
    showBySameCategory: boolean;
  };
  featuredPosts: {
    enabled: boolean;
    title: string;
    maxItems: number;
    excludeFromLatest: boolean;
    postIds: string[];
  };
  editing: {
    defaultEditorLocale: Locale;
  };
};

export function normalizeBlogEditorLocale(value: unknown): Locale {
  return typeof value === "string" && routing.locales.includes(value as Locale) ? value as Locale : "zh";
}

export function getBlogEditorLocaleOrder(value: unknown): Locale[] {
  const primary = normalizeBlogEditorLocale(value);
  return [primary, ...routing.locales.filter((locale) => locale !== primary)];
}

export function getBlogEditorFallbackOrder(value: unknown): Locale[] {
  const primary = normalizeBlogEditorLocale(value);
  return Array.from(new Set<Locale>([primary, "en", "zh", ...routing.locales]));
}

const emptySeo = (): BlogSeoSettings => ({
  title: "",
  focusKeyword: "",
  metaDescription: "",
  ogTitle: "",
  ogDescription: "",
  ogImage: ""
});

export const defaultBlogSettings: BlogSettings = {
  seo: {
    zh: { ...emptySeo(), title: "博客" },
    en: { ...emptySeo(), title: "Blog" },
    es: emptySeo(),
    fr: emptySeo(),
    ru: emptySeo(),
    ar: emptySeo()
  },
  listing: {
    postsPerPage: 12,
    showExcerpt: true,
    showCoverImage: true,
    showPublishedAt: true,
    showReadingTime: false,
    showTags: true
  },
  defaults: {
    defaultCoverImage: "",
    defaultAuthorName: "",
    defaultPostStatus: "draft"
  },
  display: {
    showIntro: false,
    intro: {
      title: "Blog",
      subtitle: "Latest Articles",
      description: ""
    },
    showTableOfContents: true,
    showReadingTime: false,
    showTags: true
  },
  share: {
    enabled: true,
    platforms: {
      facebook: true,
      x: true,
      linkedin: true,
      whatsapp: false,
      telegram: false,
      copyLink: true
    }
  },
  relatedPosts: {
    enabled: true,
    count: 3,
    showBySameTags: true,
    showBySameCategory: true
  },
  featuredPosts: {
    enabled: true,
    title: "Featured Posts",
    maxItems: 3,
    excludeFromLatest: true,
    postIds: []
  },
  editing: {
    defaultEditorLocale: "zh"
  }
};
