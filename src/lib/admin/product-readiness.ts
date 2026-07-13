import type { Prisma } from "@prisma/client";
import type { Locale } from "@/i18n/routing";
import type { ContactSettings } from "@/lib/settings/contact-settings";
import type { CartSettings } from "@/lib/settings/cart-settings";
import type { SiteLanguageSettings } from "@/lib/settings/site-language-settings";
import { normalizeProductDetailSections } from "@/lib/product-detail-sections";

export type ProductReadinessOverallStatus = "ready" | "needs_attention" | "not_ready";
export type ProductReadinessIssueSeverity = "blocker" | "warning" | "info";
export type ProductReadinessIssueCategory =
  | "basic"
  | "content"
  | "image"
  | "seo"
  | "inventory"
  | "language"
  | "conversion"
  | "pricing";

export type ProductReadinessIssue = {
  id: string;
  label: string;
  severity: ProductReadinessIssueSeverity;
  targetId?: string;
  category?: ProductReadinessIssueCategory;
};

export type ProductReadinessResult = {
  overallStatus: ProductReadinessOverallStatus;
  label: string;
  blockers: number;
  warnings: number;
  issues: ProductReadinessIssue[];
  summaryIssues: ProductReadinessIssue[];
  extraIssueCount: number;
};

type ProductReadinessTranslation = {
  locale: string;
  name?: string | null;
  description?: string | null;
};

type ProductReadinessImage = {
  alt?: string | null;
  isPrimary?: boolean;
  metadata?: Prisma.JsonValue | null;
};

export type ProductReadinessProduct = {
  slug: string;
  status: string;
  basePriceCents: bigint;
  stockQuantity: number;
  trackInventory: boolean;
  allowBackorder: boolean;
  metadata: Prisma.JsonValue | null;
  translations: ProductReadinessTranslation[];
  images: ProductReadinessImage[];
};

export type ProductReadinessContext = {
  cartSettings: CartSettings;
  contactSettings: ContactSettings;
  siteLanguageSettings: SiteLanguageSettings;
};

const issuePriority: Record<string, number> = {
  "missing-title": 10,
  "missing-en-title": 10,
  "missing-slug": 20,
  "missing-en-description": 30,
  "missing-default-description": 35,
  "missing-image": 40,
  "missing-primary-image": 45,
  "missing-contact-path": 50,
  "stock-unavailable": 60,
  "invalid-price": 65,
  "missing-meta-description": 70,
  "missing-seo-title": 80,
  "missing-focus-keyword": 90,
  "missing-image-alt": 100,
  "missing-enabled-locale-content": 110,
  "incomplete-image-seo": 120,
  "missing-seo-tags": 130,
  "zero-price": 140
};

function readObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function readBoolean(value: unknown, fallback = false) {
  return typeof value === "boolean" ? value : fallback;
}

function targetIdForIssue(id: string) {
  const targetMap: Record<string, string> = {
    "missing-title": "content",
    "missing-en-title": "content",
    "missing-slug": "basic",
    "missing-en-description": "content",
    "missing-default-description": "content",
    "missing-image": "images",
    "missing-primary-image": "images",
    "missing-image-alt": "images",
    "incomplete-image-seo": "images",
    "missing-seo-title": "seo",
    "missing-meta-description": "seo",
    "missing-focus-keyword": "seo",
    "missing-seo-tags": "seo",
    "invalid-price": "pricing",
    "zero-price": "pricing",
    "stock-unavailable": "inventory",
    "missing-enabled-locale-content": "content",
    "missing-contact-path": "conversion"
  };

  return targetMap[id] ?? "publish-checklist";
}

function categoryForIssue(id: string): ProductReadinessIssueCategory {
  const categoryMap: Record<string, ProductReadinessIssueCategory> = {
    "missing-title": "content",
    "missing-en-title": "content",
    "missing-slug": "basic",
    "missing-en-description": "content",
    "missing-default-description": "content",
    "missing-image": "image",
    "missing-primary-image": "image",
    "missing-image-alt": "image",
    "incomplete-image-seo": "image",
    "missing-seo-title": "seo",
    "missing-meta-description": "seo",
    "missing-focus-keyword": "seo",
    "missing-seo-tags": "seo",
    "invalid-price": "pricing",
    "zero-price": "pricing",
    "stock-unavailable": "inventory",
    "missing-enabled-locale-content": "language",
    "missing-contact-path": "conversion"
  };

  return categoryMap[id] ?? "basic";
}

function addIssue(issues: ProductReadinessIssue[], id: string, label: string, severity: ProductReadinessIssueSeverity) {
  issues.push({ id, label, severity, targetId: targetIdForIssue(id), category: categoryForIssue(id) });
}

function translationFor(product: ProductReadinessProduct, locale: Locale | string) {
  return product.translations.find((translation) => translation.locale === locale);
}

function hasText(value: unknown) {
  return readString(value).length > 0;
}

function hasContactPath(settings: ContactSettings) {
  return Boolean(
    settings.formEnabled ||
    settings.contactEmail.trim() ||
    settings.phone.trim() ||
    settings.phoneNumber.trim() ||
    settings.whatsapp.trim() ||
    settings.whatsappNumber.trim() ||
    settings.wechat.trim() ||
    settings.wechatId.trim() ||
    settings.wechatQrUrl.trim()
  );
}

function readSeo(metadata: Prisma.JsonValue | null) {
  const seo = readObject(readObject(metadata).seo);

  return {
    title: readString(seo.title),
    description: readString(seo.description),
    focusKeyword: readString(seo.focusKeyword),
    tags: Array.isArray(seo.tags) ? seo.tags.filter((tag) => typeof tag === "string" && tag.trim()).length : 0
  };
}

function imageSeoReady(image: ProductReadinessImage) {
  const metadata = readObject(image.metadata);
  return (
    hasText(metadata.recommendedFileName) &&
    hasText(metadata.title) &&
    hasText(metadata.caption) &&
    hasText(metadata.description)
  );
}

function sortIssues(left: ProductReadinessIssue, right: ProductReadinessIssue) {
  if (left.severity !== right.severity) {
    if (left.severity === "blocker") return -1;
    if (right.severity === "blocker") return 1;
    if (left.severity === "warning") return -1;
    if (right.severity === "warning") return 1;
  }

  return (issuePriority[left.id] ?? 999) - (issuePriority[right.id] ?? 999);
}

export function buildProductReadiness(
  product: ProductReadinessProduct,
  context: ProductReadinessContext
): ProductReadinessResult {
  const issues: ProductReadinessIssue[] = [];
  const isActive = product.status === "ACTIVE";
  const englishTranslation = translationFor(product, "en");
  const fallbackTranslation = product.translations[0];
  const defaultTranslation = translationFor(product, context.siteLanguageSettings.defaultLocale);
  const seo = readSeo(product.metadata);
  const images = product.images ?? [];

  if (!hasText(englishTranslation?.name)) {
    addIssue(
      issues,
      "missing-en-title",
      fallbackTranslation?.name ? "缺英文标题" : "缺标题",
      fallbackTranslation?.name ? "warning" : "blocker"
    );
  }

  if (!hasText(product.slug)) {
    addIssue(issues, "missing-slug", "缺 slug", "blocker");
  }

  if (!hasText(englishTranslation?.description)) {
    addIssue(issues, "missing-en-description", "缺英文详情", isActive ? "blocker" : "warning");
  }

  if (
    context.siteLanguageSettings.defaultLocale !== "en" &&
    !hasText(defaultTranslation?.description)
  ) {
    addIssue(issues, "missing-default-description", "缺默认语言详情", "warning");
  }

  if (!images.length) {
    addIssue(issues, "missing-image", "缺主图", isActive ? "blocker" : "warning");
  } else {
    if (!images.some((image) => image.isPrimary)) {
      addIssue(issues, "missing-primary-image", "未设置主图", "warning");
    }

    const missingAltCount = images.filter((image) => !hasText(image.alt)).length;
    if (missingAltCount > 0) {
      addIssue(issues, "missing-image-alt", `${missingAltCount} 张图片缺 ALT`, "warning");
    }

    const incompleteImageSeoCount = images.filter((image) => !imageSeoReady(image)).length;
    if (incompleteImageSeoCount > 0) {
      addIssue(issues, "incomplete-image-seo", "图片 SEO 信息不完整", "warning");
    }
  }

  if (!seo.title) {
    addIssue(issues, "missing-seo-title", "缺 SEO Title", "warning");
  }

  if (!seo.description) {
    addIssue(issues, "missing-meta-description", "缺 Meta Description", isActive ? "blocker" : "warning");
  }

  if (!seo.focusKeyword) {
    addIssue(issues, "missing-focus-keyword", "缺 Focus Keyword", "warning");
  }

  if (seo.tags <= 0) {
    addIssue(issues, "missing-seo-tags", "缺 SEO Tags", "warning");
  }

  if (context.cartSettings.enabled) {
    if (product.basePriceCents < BigInt(0)) {
      addIssue(issues, "invalid-price", "价格无效", "blocker");
    } else if (product.basePriceCents === BigInt(0)) {
      addIssue(issues, "zero-price", "价格为 0", "warning");
    }

    if (product.trackInventory && product.stockQuantity <= 0 && !product.allowBackorder) {
      addIssue(issues, "stock-unavailable", "库存不可售", isActive ? "blocker" : "warning");
    }
  }

  const enabledLocaleMissingCount = context.siteLanguageSettings.enabledLocales.filter((locale) => {
    const translation = translationFor(product, locale);
    return !hasText(translation?.name) || !hasText(translation?.description);
  }).length;
  if (enabledLocaleMissingCount > 0) {
    addIssue(issues, "missing-enabled-locale-content", `${enabledLocaleMissingCount} 个启用语言缺内容`, "warning");
  }

  if (!context.cartSettings.enabled) {
    const detailSections = normalizeProductDetailSections(readObject(product.metadata).detailSections);
    const inquiryEnabled = readBoolean(detailSections.inquiry.enabled);
    if (!inquiryEnabled && !hasContactPath(context.contactSettings)) {
      addIssue(issues, "missing-contact-path", "缺少询盘/联系路径", isActive ? "blocker" : "warning");
    }
  }

  const sortedIssues = [...issues].sort(sortIssues);
  const blockers = sortedIssues.filter((issue) => issue.severity === "blocker").length;
  const warnings = sortedIssues.filter((issue) => issue.severity === "warning").length;
  const overallStatus: ProductReadinessOverallStatus = blockers > 0
    ? "not_ready"
    : warnings > 0
      ? "needs_attention"
      : "ready";

  return {
    overallStatus,
    label: overallStatus === "ready" ? "可以上架" : overallStatus === "needs_attention" ? "需要注意" : "暂不适合",
    blockers,
    warnings,
    issues: sortedIssues,
    summaryIssues: sortedIssues.slice(0, 3),
    extraIssueCount: Math.max(0, sortedIssues.length - 3)
  };
}
