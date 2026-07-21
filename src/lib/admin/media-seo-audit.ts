import "server-only";

import { unstable_noStore as noStore } from "next/cache";
import type { Locale } from "@/i18n/routing";
import { getLibraryMediaAssets } from "@/lib/admin/media-assets";
import type { MediaKind } from "@/lib/admin/media-library";
import {
  parseMediaSeoAuditFilters,
  type MediaSeoAuditFilters
} from "@/lib/admin/media-seo-audit-ui";
import { groupMediaSeoUsageDrafts } from "@/lib/admin/media-seo-audit-model";
import { prisma } from "@/lib/prisma";
import { imageVariantWidths, readImageOptimization, type ImageOptimization } from "@/lib/media-image-variants";
import {
  mediaSeoEntryForLocale,
  normalizeMediaLocalizedSeo,
  type MediaLocalizedSeo,
  type MediaLocalizedSeoEntry
} from "@/lib/media-localized-seo";
import {
  auditMediaSeoContent,
  auditMediaSeoFile,
  combineMediaSeoAudits,
  type MediaSeoContentAudit,
  type MediaSeoFileAudit,
  type MediaSeoIssueType,
  type MediaSeoQualityResult,
  type MediaSeoStatus
} from "@/lib/media-seo-quality";
import { getSiteLanguageSettings } from "@/lib/settings/site-language-settings";

export type MediaSeoUsageSource = "library" | "productImage" | "productMetadata";

export type MediaSeoUsageContext = {
  key: string;
  source: MediaSeoUsageSource;
  id: string;
  productId: string;
  productTitle: string;
  locale: Locale;
  alt: string;
  title: string;
  caption: string;
  description: string;
  localizedSeo: MediaLocalizedSeo;
  legacyValues: MediaLocalizedSeoEntry;
  recommendedFileName: string;
  usesLegacyFallback: boolean;
  audit: MediaSeoContentAudit;
  quality: MediaSeoQualityResult;
};

export type MediaSeoAuditItem = {
  id: string;
  canonicalKey: string;
  url: string;
  displayName: string;
  actualFileName: string;
  recommendedFileName: string;
  contentType: string;
  size: number | null;
  imageOptimization: ImageOptimization | null;
  createdAt: Date;
  detailSource: MediaSeoUsageSource;
  detailProductId: string;
  fileAudit: MediaSeoFileAudit;
  usageContexts: MediaSeoUsageContext[];
  overallScore: number;
  overallStatus: MediaSeoStatus;
  accessibilityScore: number;
  contentScore: number;
  technicalScore: number;
  worstContentScore: number;
  issues: MediaSeoQualityResult["issues"];
};

export type MediaSeoAuditDraft = {
  id: string;
  source: MediaSeoUsageSource;
  url: string;
  displayName: string;
  actualFileName: string;
  recommendedFileName: string;
  legacyValues: MediaLocalizedSeoEntry;
  localizedSeo: MediaLocalizedSeo;
  contentType: string;
  size: number | null;
  imageOptimization: ImageOptimization | null;
  productId: string;
  productTitle: string;
  createdAt: Date;
};

type MediaMetadata = {
  id?: string;
  kind?: MediaKind;
  url?: string;
  fileName?: string;
  originalFileName?: string;
  mimeType?: string;
  displayName?: string;
  recommendedFileName?: string;
  alt?: string;
  title?: string;
  caption?: string;
  description?: string;
  localizedSeo?: MediaLocalizedSeo;
  contentType?: string;
  size?: number;
};

function readObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function readNumber(value: unknown) {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) && numberValue >= 0 ? numberValue : null;
}

function fileNameFromUrl(url: string) {
  try {
    return decodeURIComponent(url.split(/[?#]/, 1)[0].split("/").pop() ?? url);
  } catch {
    return url.split(/[?#]/, 1)[0].split("/").pop() ?? url;
  }
}

function readProductTitle(product: { slug: string; translations: Array<{ locale: string; name: string }> }) {
  return product.translations.find((item) => item.locale === "en")?.name ?? product.translations[0]?.name ?? product.slug;
}

function usesFieldLevelLegacyFallback(localized: MediaLocalizedSeoEntry, legacy: MediaLocalizedSeoEntry) {
  return (Object.keys(localized) as Array<keyof MediaLocalizedSeoEntry>).some(
    (field) => !localized[field] && Boolean(legacy[field])
  );
}

function responsiveInput(optimization: ImageOptimization | null) {
  const configuredWidths = Object.values(imageVariantWidths);
  const expectedWidths = optimization?.original.width
    ? configuredWidths.filter((width) => width <= optimization.original.width)
    : configuredWidths;
  const normalizedExpectedWidths = expectedWidths.length
    ? expectedWidths
    : optimization?.original.width ? [Math.max(1, optimization.original.width)] : configuredWidths;
  return optimization
    ? {
        original: optimization.original,
        variants: Object.entries(optimization.variants).flatMap(([label, variant]) => variant ? [{
          label,
          url: variant.url,
          width: variant.width,
          height: variant.height,
          sizeBytes: variant.sizeBytes,
          format: variant.format,
          mimeType: "image/webp"
        }] : []),
        expectedWidths: normalizedExpectedWidths
      }
    : { variants: [], expectedWidths: normalizedExpectedWidths };
}

export function createMediaSeoAuditItems(drafts: MediaSeoAuditDraft[], locale: Locale) {
  return groupMediaSeoUsageDrafts(drafts).map(({ canonicalKey, contexts }): MediaSeoAuditItem => {
    const representative = contexts.find((context) => context.source === "library") ?? contexts[0];
    const imageOptimization = contexts.find((context) => context.imageOptimization)?.imageOptimization ?? representative.imageOptimization;
    const size = contexts.find((context) => context.size !== null)?.size ?? representative.size;
    const contentType = contexts.find((context) => context.contentType)?.contentType ?? representative.contentType;
    const recommendedFileName = contexts.find((context) => context.recommendedFileName)?.recommendedFileName ?? "";
    const firstSelectedSeo = mediaSeoEntryForLocale(representative.localizedSeo, locale);
    const fileAudit = auditMediaSeoFile({
      fileName: representative.actualFileName,
      displayName: representative.displayName,
      recommendedFileName,
      ...firstSelectedSeo,
      contentType,
      size,
      responsive: responsiveInput(imageOptimization)
    });
    const usageContexts = contexts.map((context): MediaSeoUsageContext => {
      const selectedSeo = mediaSeoEntryForLocale(context.localizedSeo, locale);
      const audit = auditMediaSeoContent(selectedSeo);
      return {
        key: `${context.source}:${context.productId || "standalone"}:${context.id}:${locale}`,
        source: context.source,
        id: context.id,
        productId: context.productId,
        productTitle: context.productTitle,
        locale,
        ...selectedSeo,
        localizedSeo: context.localizedSeo,
        legacyValues: context.legacyValues,
        recommendedFileName: context.recommendedFileName,
        usesLegacyFallback: usesFieldLevelLegacyFallback(selectedSeo, context.legacyValues),
        audit,
        quality: combineMediaSeoAudits(fileAudit, audit)
      };
    });
    const worstContext = [...usageContexts].sort((left, right) => left.quality.overallScore - right.quality.overallScore)[0];
    const uniqueIssues = new Map<string, MediaSeoQualityResult["issues"][number]>();
    for (const issue of [...fileAudit.issues, ...usageContexts.flatMap((context) => context.audit.issues)]) {
      uniqueIssues.set(`${issue.type}:${issue.label}`, issue);
    }
    return {
      id: representative.id,
      canonicalKey,
      url: representative.url,
      displayName: representative.displayName,
      actualFileName: representative.actualFileName,
      recommendedFileName,
      contentType,
      size,
      imageOptimization,
      createdAt: new Date(Math.max(...contexts.map((context) => context.createdAt.getTime()))),
      detailSource: representative.source,
      detailProductId: representative.productId,
      fileAudit,
      usageContexts,
      overallScore: worstContext?.quality.overallScore ?? fileAudit.score,
      overallStatus: worstContext?.quality.overallStatus ?? fileAudit.status,
      accessibilityScore: worstContext?.audit.accessibilityScore ?? 100,
      contentScore: worstContext?.audit.completenessScore ?? 100,
      technicalScore: fileAudit.score,
      worstContentScore: worstContext?.audit.score ?? 100,
      issues: Array.from(uniqueIssues.values())
    };
  });
}

function sourceMatches(item: MediaSeoAuditItem, source: MediaSeoAuditFilters["source"]) {
  if (source === "all") return true;
  if (source === "mixed") {
    return item.usageContexts.length > 1 || new Set(item.usageContexts.map((context) => context.source)).size > 1;
  }
  return item.usageContexts.some((context) => context.source === source);
}

function queryMatches(item: MediaSeoAuditItem, query: string) {
  if (!query) return true;
  const haystack = [
    item.displayName,
    item.actualFileName,
    item.recommendedFileName,
    item.url,
    ...item.usageContexts.flatMap((context) => [
      context.alt, context.title, context.caption, context.description, context.productTitle
    ])
  ].join("\n").toLowerCase();
  return haystack.includes(query.toLowerCase());
}

function summarize(items: MediaSeoAuditItem[]) {
  const issueCounts = Object.fromEntries([
    "missing-alt", "missing-title", "missing-caption", "missing-description", "bad-file-name", "large-file", "format",
    "missing-optimized-variants", "incomplete-responsive-variants", "missing-webp-variants", "large-optimized-variant", "original-large-but-optimized"
  ].map((issue) => [issue, 0])) as Record<MediaSeoIssueType, number>;
  const statusCounts: Record<MediaSeoStatus, number> = { good: 0, needs_attention: 0, poor: 0 };
  for (const item of items) {
    statusCounts[item.overallStatus] += 1;
    new Set(item.issues.map((issue) => issue.type)).forEach((issue) => { issueCounts[issue] += 1; });
  }
  return {
    totalImages: items.length,
    averageScore: items.length ? Math.round(items.reduce((sum, item) => sum + item.overallScore, 0) / items.length) : 0,
    issueCounts,
    statusCounts,
    responsiveCounts: {
      optimized: items.filter((item) => item.fileAudit.responsive.status === "optimized").length,
      missing: items.filter((item) => item.fileAudit.responsive.status === "missing" || item.fileAudit.responsive.status === "unknown").length,
      incomplete: items.filter((item) => item.fileAudit.responsive.status === "incomplete").length,
      allWebp: items.filter((item) => item.fileAudit.responsive.variantCount > 0 && item.fileAudit.responsive.webpVariantCount === item.fileAudit.responsive.variantCount).length,
      largeOptimizedVariant: items.filter((item) => item.fileAudit.issues.some((issue) => issue.type === "large-optimized-variant")).length,
      originalLargeButOptimized: items.filter((item) => item.fileAudit.issues.some((issue) => issue.type === "original-large-but-optimized")).length,
      averageVariantCount: items.length ? Number((items.reduce((sum, item) => sum + item.fileAudit.responsive.variantCount, 0) / items.length).toFixed(1)) : 0
    }
  };
}

function sortItems(items: MediaSeoAuditItem[], sort: MediaSeoAuditFilters["sort"]) {
  return [...items].sort((left, right) => {
    if (sort === "best") return right.overallScore - left.overallScore || left.worstContentScore - right.worstContentScore;
    if (sort === "newest") return right.createdAt.getTime() - left.createdAt.getTime();
    if (sort === "oldest") return left.createdAt.getTime() - right.createdAt.getTime();
    if (sort === "largest") return (right.size ?? -1) - (left.size ?? -1);
    if (sort === "smallest") return (left.size ?? Number.MAX_SAFE_INTEGER) - (right.size ?? Number.MAX_SAFE_INTEGER);
    return left.overallScore - right.overallScore
      || left.worstContentScore - right.worstContentScore
      || right.createdAt.getTime() - left.createdAt.getTime();
  });
}

export async function getMediaSeoAuditData(input: Record<string, string | undefined> = {}) {
  noStore();
  const [images, products, libraryAssets, languageSettings] = await Promise.all([
    prisma.productImage.findMany({ include: { product: { include: { translations: true } } }, orderBy: { createdAt: "desc" } }),
    prisma.product.findMany({
      where: { deletedAt: null },
      select: { id: true, slug: true, metadata: true, createdAt: true, translations: { select: { locale: true, name: true } } },
      orderBy: { createdAt: "desc" }
    }),
    getLibraryMediaAssets(),
    getSiteLanguageSettings()
  ]);
  const filters = parseMediaSeoAuditFilters(input, languageSettings.enabledLocales, languageSettings.defaultLocale);

  const productImageDrafts: MediaSeoAuditDraft[] = images.map((image) => {
    const metadata = readObject(image.metadata);
    const actualFileName = readString(metadata.fileName) || fileNameFromUrl(image.url);
    return {
      id: image.id,
      source: "productImage",
      url: image.url,
      displayName: readString(metadata.displayName) || readString(metadata.originalFileName) || actualFileName,
      actualFileName,
      recommendedFileName: readString(metadata.recommendedFileName),
      legacyValues: {
        alt: image.alt ?? readString(metadata.alt),
        title: readString(metadata.title),
        caption: readString(metadata.caption),
        description: readString(metadata.description)
      },
      localizedSeo: normalizeMediaLocalizedSeo(metadata.localizedSeo),
      contentType: readString(metadata.mimeType) || "image",
      size: readNumber(metadata.size),
      imageOptimization: readImageOptimization(metadata),
      productId: image.productId,
      productTitle: readProductTitle(image.product),
      createdAt: image.createdAt
    };
  });

  const productMetadataDrafts: MediaSeoAuditDraft[] = products.flatMap((product) => {
    const metadata = readObject(product.metadata);
    const media = Array.isArray(metadata.media) ? metadata.media as MediaMetadata[] : [];
    const productTitle = readProductTitle(product);
    return media.filter((item) => item.id && item.url && item.kind === "image").map((item) => {
      const url = item.url ?? "";
      const actualFileName = readString(item.fileName) || fileNameFromUrl(url);
      return {
        id: item.id ?? "",
        source: "productMetadata" as const,
        url,
        displayName: readString(item.displayName) || readString(item.originalFileName) || actualFileName,
        actualFileName,
        recommendedFileName: readString(item.recommendedFileName),
        legacyValues: {
          alt: readString(item.alt), title: readString(item.title), caption: readString(item.caption), description: readString(item.description)
        },
        localizedSeo: normalizeMediaLocalizedSeo(item.localizedSeo),
        contentType: readString(item.mimeType) || readString(item.contentType) || "image",
        size: readNumber(item.size),
        imageOptimization: readImageOptimization(item),
        productId: product.id,
        productTitle,
        createdAt: product.createdAt
      };
    });
  });

  const libraryDrafts: MediaSeoAuditDraft[] = libraryAssets.filter((asset) => asset.kind === "image").map((asset) => ({
    id: asset.id,
    source: "library",
    url: asset.url,
    displayName: asset.displayName || asset.originalFileName || asset.fileName,
    actualFileName: asset.fileName || fileNameFromUrl(asset.url),
    recommendedFileName: asset.recommendedFileName,
    legacyValues: { alt: asset.alt, title: asset.title, caption: asset.caption, description: asset.description },
    localizedSeo: asset.localizedSeo,
    contentType: asset.mimeType || "image",
    size: readNumber(asset.size),
    imageOptimization: asset.imageOptimization,
    productId: "",
    productTitle: "独立媒体",
    createdAt: new Date(asset.createdAt)
  }));

  const allItems = createMediaSeoAuditItems([...libraryDrafts, ...productImageDrafts, ...productMetadataDrafts], filters.locale);
  const baseItems = allItems.filter((item) =>
    queryMatches(item, filters.q)
    && (!filters.productId || item.usageContexts.some((context) => context.productId === filters.productId))
    && sourceMatches(item, filters.source)
  );
  // Core statistics follow search/product/source/locale context, but intentionally ignore status/issue/delivery/page.
  const summary = summarize(baseItems);
  const filteredItems = sortItems(baseItems.filter((item) => {
    if (filters.status !== "all" && item.overallStatus !== filters.status) return false;
    if (filters.issue !== "all" && !item.issues.some((issue) => issue.type === filters.issue)) return false;
    if (filters.delivery !== "all") {
      const delivery = item.fileAudit.responsive.status === "unknown" ? "missing" : item.fileAudit.responsive.status;
      if (delivery !== filters.delivery) return false;
    }
    return true;
  }), filters.sort);
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / filters.pageSize));
  const page = Math.min(filters.page, totalPages);
  const offset = (page - 1) * filters.pageSize;
  const productOptions = Array.from(new Map(
    allItems.flatMap((item) => item.usageContexts)
      .filter((context) => context.productId)
      .map((context) => [context.productId, { productId: context.productId, productTitle: context.productTitle }])
  ).values()).sort((left, right) => left.productTitle.localeCompare(right.productTitle));

  return {
    items: filteredItems.slice(offset, offset + filters.pageSize),
    summary,
    filters: { ...filters, page },
    selectedIssue: filters.issue,
    selectedLocale: filters.locale,
    page,
    pageSize: filters.pageSize,
    totalPages,
    totalMatching: filteredItems.length,
    totalImages: allItems.length,
    enabledLocales: languageSettings.enabledLocales,
    defaultLocale: languageSettings.defaultLocale,
    productOptions,
    legacyFallbackCount: baseItems.filter((item) => item.usageContexts.some((context) => context.usesLegacyFallback)).length
  };
}
