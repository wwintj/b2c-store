import "server-only";

import { unstable_noStore as noStore } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getLibraryMediaAssets } from "@/lib/admin/media-assets";
import type { Locale } from "@/i18n/routing";
import { isMediaSeoLocale, mediaSeoEntryForLocale, normalizeMediaLocalizedSeo, type MediaLocalizedSeo } from "@/lib/media-localized-seo";
import { getSiteLanguageSettings } from "@/lib/settings/site-language-settings";
import { getMediaCanonicalKey, type MediaKind, type MediaReference } from "@/lib/admin/media-library";
import { imageVariantWidths, readImageOptimization, type ImageOptimization } from "@/lib/media-image-variants";
import {
  auditMediaSeoQuality,
  type MediaSeoIssueType,
  type MediaSeoQualityResult,
  type MediaSeoStatus
} from "@/lib/media-seo-quality";

export type MediaSeoAuditFilter =
  | "all"
  | MediaSeoIssueType
  | "poor"
  | "good";

export type MediaSeoAuditItem = {
  id: string;
  kind: Extract<MediaKind, "image">;
  url: string;
  fileName: string;
  displayName: string;
  recommendedFileName: string;
  alt: string;
  title: string;
  caption: string;
  description: string;
  localizedSeo: MediaLocalizedSeo;
  usesLegacyFallback: boolean;
  contentType: string;
  size: number | null;
  imageOptimization: ImageOptimization | null;
  productId: string;
  productTitle: string;
  source: "productImage" | "productMetadata" | "library";
  createdAt: Date;
  canonicalKey: string;
  references: MediaReference[];
  audit: MediaSeoQualityResult;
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

const defaultPageSize = 20;
const supportedPageSizes = new Set([10, 20, 50, 100]);
const supportedFilters = new Set<MediaSeoAuditFilter>([
  "all",
  "missing-alt",
  "missing-title",
  "missing-caption",
  "missing-description",
  "bad-file-name",
  "large-file",
  "format",
  "missing-optimized-variants",
  "incomplete-responsive-variants",
  "large-optimized-variant",
  "poor",
  "good"
]);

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

function usesFieldLevelLegacyFallback(
  localized: Record<"alt" | "title" | "caption" | "description", string>,
  legacy: Record<"alt" | "title" | "caption" | "description", string>
) {
  return (Object.keys(localized) as Array<keyof typeof localized>).some(
    (field) => !localized[field] && Boolean(legacy[field])
  );
}

function fileNameFromUrl(url: string) {
  return decodeURIComponent(url.split("/").pop() ?? url);
}

function readProductTitle(product: {
  slug: string;
  translations: Array<{ locale: string; name: string }>;
}) {
  return (
    product.translations.find((item) => item.locale === "en")?.name ??
    product.translations[0]?.name ??
    product.slug
  );
}

function referenceSummary(references: MediaReference[]) {
  const independent = references.some((reference) => reference.type === "independent");
  const products = references.filter((reference) => reference.type === "product");
  if (independent && products.length === 1) return `独立媒体 + ${products[0]?.label}`;
  if (independent && products.length > 1) return `独立媒体 + ${products.length} 个产品`;
  if (independent) return "独立媒体";
  if (products.length === 1) return products[0]?.label ?? "未关联";
  if (products.length > 1) return `被 ${products.length} 个产品使用`;
  return "未关联";
}

function uniqueReferences(references: MediaReference[]) {
  const seen = new Set<string>();
  return references.filter((reference) => {
    const key = `${reference.type}:${reference.productId ?? reference.label}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function withAudit(item: Omit<MediaSeoAuditItem, "audit">): MediaSeoAuditItem {
  return {
    ...item,
    audit: auditMediaSeoQuality({
      fileName: item.fileName,
      displayName: item.displayName,
      recommendedFileName: item.recommendedFileName,
      alt: item.alt,
      title: item.title,
      caption: item.caption,
      description: item.description,
      contentType: item.contentType,
      size: item.size,
      responsive: responsiveInput(item.imageOptimization)
    })
  };
}

function responsiveInput(optimization: ImageOptimization | null) {
  const configuredWidths = Object.values(imageVariantWidths);
  const expectedWidths = optimization?.original.width
    ? configuredWidths.filter((width) => width <= optimization.original.width)
    : configuredWidths;
  const normalizedExpectedWidths = expectedWidths.length
    ? expectedWidths
    : optimization?.original.width
      ? [Math.max(1, optimization.original.width)]
      : configuredWidths;

  return optimization
    ? {
        original: optimization.original,
        variants: (Object.entries(optimization.variants) as Array<[string, ImageOptimization["variants"][keyof ImageOptimization["variants"]]]>)
          .flatMap(([label, variant]) => variant ? [{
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
    : {
        variants: [],
        expectedWidths: normalizedExpectedWidths
      };
}

function mergeAuditItems(items: Array<Omit<MediaSeoAuditItem, "audit">>) {
  const grouped = new Map<string, Omit<MediaSeoAuditItem, "audit">>();
  for (const item of items) {
    if (!item.canonicalKey) continue;
    const current = grouped.get(item.canonicalKey);
    if (!current) {
      grouped.set(item.canonicalKey, item);
      continue;
    }

    const references = uniqueReferences([...current.references, ...item.references]);
    grouped.set(item.canonicalKey, {
      ...current,
      displayName: current.displayName || item.displayName,
      recommendedFileName: current.recommendedFileName || item.recommendedFileName,
      alt: current.alt || item.alt,
      title: current.title || item.title,
      caption: current.caption || item.caption,
      description: current.description || item.description,
      localizedSeo: current.localizedSeo,
      usesLegacyFallback: current.usesLegacyFallback,
      contentType: current.contentType || item.contentType,
      size: current.size ?? item.size,
      imageOptimization: current.imageOptimization || item.imageOptimization,
      productTitle: referenceSummary(references),
      references
    });
  }

  return Array.from(grouped.values()).map(withAudit);
}

function normalizeFilter(issue?: string): MediaSeoAuditFilter {
  return supportedFilters.has(issue as MediaSeoAuditFilter) ? issue as MediaSeoAuditFilter : "all";
}

function matchesFilter(item: MediaSeoAuditItem, filter: MediaSeoAuditFilter) {
  if (filter === "all") return true;
  if (filter === "poor") return item.audit.status === "poor";
  if (filter === "good") return item.audit.status === "good";
  return item.audit.issues.some((issue) => issue.type === filter);
}

function summarize(items: MediaSeoAuditItem[]) {
  const issueCounts: Record<MediaSeoIssueType, number> = {
    "missing-alt": 0,
    "missing-title": 0,
    "missing-caption": 0,
    "missing-description": 0,
    "bad-file-name": 0,
    "large-file": 0,
    format: 0,
    "missing-optimized-variants": 0,
    "incomplete-responsive-variants": 0,
    "missing-webp-variants": 0,
    "large-optimized-variant": 0,
    "original-large-but-optimized": 0
  };
  const statusCounts: Record<MediaSeoStatus, number> = {
    good: 0,
    needs_attention: 0,
    poor: 0
  };

  for (const item of items) {
    statusCounts[item.audit.status] += 1;
    const countedTypes = new Set<MediaSeoIssueType>();
    for (const issue of item.audit.issues) {
      countedTypes.add(issue.type);
    }
    countedTypes.forEach((type) => {
      issueCounts[type] += 1;
    });
  }

  const averageScore = items.length
    ? Math.round(items.reduce((sum, item) => sum + item.audit.score, 0) / items.length)
    : 0;
  const optimizedCount = items.filter((item) => item.audit.responsive.status === "optimized").length;
  const missingOptimizedCount = items.filter((item) => item.audit.responsive.status === "missing").length;
  const incompleteOptimizedCount = items.filter((item) => item.audit.responsive.status === "incomplete").length;
  const allWebpCount = items.filter((item) =>
    item.audit.responsive.variantCount > 0
    && item.audit.responsive.webpVariantCount === item.audit.responsive.variantCount
  ).length;
  const largeOptimizedVariantCount = items.filter((item) =>
    item.audit.issues.some((issue) => issue.type === "large-optimized-variant")
  ).length;
  const originalLargeButOptimizedCount = items.filter((item) =>
    item.audit.issues.some((issue) => issue.type === "original-large-but-optimized")
  ).length;
  const averageVariantCount = items.length
    ? Number((items.reduce((sum, item) => sum + item.audit.responsive.variantCount, 0) / items.length).toFixed(1))
    : 0;

  return {
    totalImages: items.length,
    averageScore,
    issueCounts,
    statusCounts,
    responsiveCounts: {
      optimized: optimizedCount,
      missing: missingOptimizedCount,
      incomplete: incompleteOptimizedCount,
      allWebp: allWebpCount,
      largeOptimizedVariant: largeOptimizedVariantCount,
      originalLargeButOptimized: originalLargeButOptimizedCount,
      averageVariantCount
    }
  };
}

function clampPage(value?: string) {
  const page = Number.parseInt(value ?? "1", 10);
  return Number.isFinite(page) && page > 0 ? page : 1;
}

function normalizePageSize(value?: string) {
  const nextPageSize = Number.parseInt(value ?? String(defaultPageSize), 10);
  return supportedPageSizes.has(nextPageSize) ? nextPageSize : defaultPageSize;
}

export async function getMediaSeoAuditData({
  issue,
  page,
  pageSize,
  locale
}: {
  issue?: string;
  page?: string;
  pageSize?: string;
  locale?: string;
} = {}) {
  noStore();

  const [images, products, libraryAssets, languageSettings] = await Promise.all([
    prisma.productImage.findMany({
      include: {
        product: {
          include: {
            translations: true
          }
        }
      },
      orderBy: {
        createdAt: "desc"
      }
    }),
    prisma.product.findMany({
      where: {
        deletedAt: null
      },
      select: {
        id: true,
        slug: true,
        metadata: true,
        createdAt: true,
        translations: {
          select: {
            locale: true,
            name: true
          }
        }
      },
      orderBy: {
        createdAt: "desc"
      }
    }),
    getLibraryMediaAssets(),
    getSiteLanguageSettings()
  ]);
  const selectedLocale: Locale = isMediaSeoLocale(locale) && languageSettings.enabledLocales.includes(locale)
    ? locale
    : languageSettings.defaultLocale;

  const productImageItems = images.map((image) => {
    const metadata = readObject(image.metadata);
    const fileName = readString(metadata.originalFileName) || readString(metadata.fileName) || fileNameFromUrl(image.url);
    const productTitle = readProductTitle(image.product);
    const localizedSeo = normalizeMediaLocalizedSeo(metadata.localizedSeo);
    const selectedSeo = mediaSeoEntryForLocale(localizedSeo, selectedLocale);
    const legacy = {
      alt: image.alt ?? readString(metadata.alt),
      title: readString(metadata.title),
      caption: readString(metadata.caption),
      description: readString(metadata.description)
    };

    return {
      id: image.id,
      kind: "image" as const,
      url: image.url,
      fileName,
      displayName: readString(metadata.displayName) || fileName,
      recommendedFileName: readString(metadata.recommendedFileName),
      ...selectedSeo,
      localizedSeo,
      usesLegacyFallback: usesFieldLevelLegacyFallback(selectedSeo, legacy),
      contentType: readString(metadata.mimeType) || "image",
      size: readNumber(metadata.size),
      imageOptimization: readImageOptimization(metadata),
      productId: image.productId,
      productTitle,
      source: "productImage" as const,
      createdAt: image.createdAt,
      canonicalKey: getMediaCanonicalKey(image.url),
      references: [{ type: "product" as const, label: productTitle, productId: image.productId }]
    };
  });

  const productMetadataItems = products.flatMap((product) => {
    const metadata = readObject(product.metadata);
    const media = Array.isArray(metadata.media) ? metadata.media as MediaMetadata[] : [];
    const productTitle = readProductTitle(product);

    return media
      .filter((item) => item.id && item.url && item.kind === "image")
      .map((item) => {
        const fileName = item.originalFileName || item.fileName || fileNameFromUrl(item.url || "");
        const localizedSeo = normalizeMediaLocalizedSeo(item.localizedSeo);
        const selectedSeo = mediaSeoEntryForLocale(localizedSeo, selectedLocale);
        const legacy = { alt: readString(item.alt), title: readString(item.title), caption: readString(item.caption), description: readString(item.description) };
        return {
          id: item.id || "",
          kind: "image" as const,
          url: item.url || "",
          fileName,
          displayName: readString(item.displayName) || fileName,
          recommendedFileName: readString(item.recommendedFileName),
          ...selectedSeo,
          localizedSeo,
          usesLegacyFallback: usesFieldLevelLegacyFallback(selectedSeo, legacy),
          contentType: item.mimeType || item.contentType || "image",
          size: readNumber(item.size),
          imageOptimization: readImageOptimization(item),
          productId: product.id,
          productTitle,
          source: "productMetadata" as const,
          createdAt: product.createdAt,
          canonicalKey: getMediaCanonicalKey(item.url || ""),
          references: [{ type: "product" as const, label: productTitle, productId: product.id }]
        };
      });
  });

  const libraryItems = libraryAssets
    .filter((asset) => asset.kind === "image")
    .map((asset) => {
      const selectedSeo = mediaSeoEntryForLocale(asset.localizedSeo, selectedLocale);
      const legacy = { alt: asset.alt, title: asset.title, caption: asset.caption, description: asset.description };
      return {
      id: asset.id,
      kind: "image" as const,
      url: asset.url,
      fileName: asset.fileName || asset.originalFileName || fileNameFromUrl(asset.url),
      displayName: asset.displayName || asset.fileName || fileNameFromUrl(asset.url),
      recommendedFileName: asset.recommendedFileName,
      ...selectedSeo,
      localizedSeo: asset.localizedSeo,
      usesLegacyFallback: usesFieldLevelLegacyFallback(selectedSeo, legacy),
      contentType: asset.mimeType || "image",
      size: readNumber(asset.size),
      imageOptimization: asset.imageOptimization,
      productId: "",
      productTitle: "独立媒体",
      source: "library" as const,
      createdAt: new Date(asset.createdAt),
      canonicalKey: getMediaCanonicalKey(asset.url),
      references: [{ type: "independent" as const, label: "独立媒体" }]
    };
    });

  const items = mergeAuditItems([...libraryItems, ...productImageItems, ...productMetadataItems])
    .sort((left, right) => left.audit.score - right.audit.score || right.createdAt.getTime() - left.createdAt.getTime());
  const selectedIssue = normalizeFilter(issue);
  const selectedPageSize = normalizePageSize(pageSize);
  const summary = summarize(items);
  const filteredItems = items.filter((item) => matchesFilter(item, selectedIssue));
  const selectedPage = clampPage(page);
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / selectedPageSize));
  const currentPage = Math.min(selectedPage, totalPages);
  const pageStart = (currentPage - 1) * selectedPageSize;

  return {
    items: filteredItems.slice(pageStart, pageStart + selectedPageSize),
    summary,
    selectedIssue,
    page: currentPage,
    pageSize: selectedPageSize,
    totalPages,
    totalMatching: filteredItems.length,
    selectedLocale,
    enabledLocales: languageSettings.enabledLocales,
    defaultLocale: languageSettings.defaultLocale,
    legacyFallbackCount: items.filter((item) => item.usesLegacyFallback).length
  };
}
