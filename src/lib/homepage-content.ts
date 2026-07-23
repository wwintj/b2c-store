import { routing, type Locale } from "@/i18n/routing";

export const homepageContentFields = [
  "heroEyebrow",
  "heroTitle",
  "heroDescription",
  "browseProductsButton",
  "contactButton",
  "featuredProductsEyebrow",
  "featuredProductsTitle",
  "viewAllProductsButton",
  "blogEyebrow",
  "featuredBlogTitle",
  "latestBlogTitle",
  "viewAllArticlesButton",
  "servicesEyebrow",
  "servicesTitle",
  "servicesDescription",
  "viewServiceButton",
  "contactCtaTitle",
  "contactCtaDescription",
  "contactCtaButton"
] as const;

export type HomepageContentField = typeof homepageContentFields[number];
export type HomepageContentLocale = Record<HomepageContentField, string>;

export const homepageSectionKeys = [
  "featuredProductsEnabled",
  "blogEnabled",
  "servicesEnabled",
  "contactCtaEnabled"
] as const;

export type HomepageSectionKey = typeof homepageSectionKeys[number];
export type HomepageSectionSettings = Record<HomepageSectionKey, boolean>;

export type LegacyHomepageContentSettings = {
  eyebrow: string;
  title: string;
  description: string;
  browseProducts: string;
  contactButton: string;
  contactTitle: string;
  contactDescription: string;
  servicesEyebrow: string;
  servicesTitle: string;
  servicesDescription: string;
};

export type HomepageContentSettings = {
  version: 2;
  sections: HomepageSectionSettings;
  locales: Record<Locale, HomepageContentLocale>;
  legacy: LegacyHomepageContentSettings;
};

export const homepageContentFieldLimits: Record<HomepageContentField, number> = {
  heroEyebrow: 100,
  heroTitle: 200,
  heroDescription: 1200,
  browseProductsButton: 100,
  contactButton: 100,
  featuredProductsEyebrow: 100,
  featuredProductsTitle: 200,
  viewAllProductsButton: 100,
  blogEyebrow: 100,
  featuredBlogTitle: 200,
  latestBlogTitle: 200,
  viewAllArticlesButton: 100,
  servicesEyebrow: 100,
  servicesTitle: 200,
  servicesDescription: 1200,
  viewServiceButton: 100,
  contactCtaTitle: 200,
  contactCtaDescription: 1200,
  contactCtaButton: 100
};

export const homepageContentFieldLabels: Record<HomepageContentField, string> = {
  heroEyebrow: "顶部小标题",
  heroTitle: "主标题",
  heroDescription: "简介",
  browseProductsButton: "查看产品按钮",
  contactButton: "联系我们按钮",
  featuredProductsEyebrow: "顶部小标题",
  featuredProductsTitle: "区块标题",
  viewAllProductsButton: "查看全部产品按钮",
  blogEyebrow: "顶部小标题",
  featuredBlogTitle: "精选文章标题",
  latestBlogTitle: "最新文章标题",
  viewAllArticlesButton: "查看全部文章按钮",
  servicesEyebrow: "顶部小标题",
  servicesTitle: "区块标题",
  servicesDescription: "区块说明",
  viewServiceButton: "查看服务按钮",
  contactCtaTitle: "标题",
  contactCtaDescription: "说明",
  contactCtaButton: "按钮文字"
};

export const homepageContentGroups = [
  {
    id: "hero",
    label: "Hero 首屏",
    fields: [
      "heroEyebrow",
      "heroTitle",
      "heroDescription",
      "browseProductsButton",
      "contactButton"
    ]
  },
  {
    id: "featured-products",
    label: "精选产品",
    fields: [
      "featuredProductsEyebrow",
      "featuredProductsTitle",
      "viewAllProductsButton"
    ]
  },
  {
    id: "blog",
    label: "Blog",
    fields: [
      "blogEyebrow",
      "featuredBlogTitle",
      "latestBlogTitle",
      "viewAllArticlesButton"
    ]
  },
  {
    id: "services",
    label: "服务产品",
    fields: [
      "servicesEyebrow",
      "servicesTitle",
      "servicesDescription",
      "viewServiceButton"
    ]
  },
  {
    id: "contact-cta",
    label: "底部联系 CTA",
    fields: [
      "contactCtaTitle",
      "contactCtaDescription",
      "contactCtaButton"
    ]
  }
] as const satisfies ReadonlyArray<{
  id: string;
  label: string;
  fields: ReadonlyArray<HomepageContentField>;
}>;

export function createEmptyHomepageContentLocale(): HomepageContentLocale {
  return Object.fromEntries(homepageContentFields.map((field) => [field, ""])) as HomepageContentLocale;
}

function emptyLegacy(): LegacyHomepageContentSettings {
  return {
    eyebrow: "",
    title: "",
    description: "",
    browseProducts: "",
    contactButton: "",
    contactTitle: "",
    contactDescription: "",
    servicesEyebrow: "",
    servicesTitle: "",
    servicesDescription: ""
  };
}

export const defaultHomepageContentSettings: HomepageContentSettings = {
  version: 2,
  sections: {
    featuredProductsEnabled: true,
    blogEnabled: true,
    servicesEnabled: true,
    contactCtaEnabled: true
  },
  locales: Object.fromEntries(
    routing.locales.map((locale) => [locale, createEmptyHomepageContentLocale()])
  ) as Record<Locale, HomepageContentLocale>,
  legacy: emptyLegacy()
};

export function homepageContentSelectionKey(locale: Locale, field: HomepageContentField) {
  return `${locale}:${field}`;
}

export function applyHomepageContentDraft(
  current: Record<Locale, HomepageContentLocale>,
  draft: { locales: Partial<Record<Locale, HomepageContentLocale>> },
  selectedFields: ReadonlySet<string>
) {
  return Object.fromEntries(
    routing.locales.map((locale) => {
      const localeDraft = draft.locales[locale];
      if (!localeDraft) return [locale, current[locale]];
      const next = { ...current[locale] };
      for (const field of homepageContentFields) {
        if (selectedFields.has(homepageContentSelectionKey(locale, field))) {
          next[field] = localeDraft[field];
        }
      }
      return [locale, next];
    })
  ) as Record<Locale, HomepageContentLocale>;
}
