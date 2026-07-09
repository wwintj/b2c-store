import "server-only";

import { unstable_noStore as noStore } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getLibraryMediaAssets } from "@/lib/admin/media-assets";
import { getMediaCanonicalKey, type MediaKind, type MediaReference } from "@/lib/admin/media-library";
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
  contentType: string;
  size: number | null;
  productTitle: string;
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
  contentType?: string;
  size?: number;
};

const pageSize = 50;
const supportedFilters = new Set<MediaSeoAuditFilter>([
  "all",
  "missing-alt",
  "missing-title",
  "missing-caption",
  "missing-description",
  "bad-file-name",
  "large-file",
  "format",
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
      size: item.size
    })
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
      contentType: current.contentType || item.contentType,
      size: current.size ?? item.size,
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
    format: 0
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

  return {
    totalImages: items.length,
    averageScore,
    issueCounts,
    statusCounts
  };
}

function clampPage(value?: string) {
  const page = Number.parseInt(value ?? "1", 10);
  return Number.isFinite(page) && page > 0 ? page : 1;
}

export async function getMediaSeoAuditData({
  issue,
  page
}: {
  issue?: string;
  page?: string;
} = {}) {
  noStore();

  const [images, products, libraryAssets] = await Promise.all([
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
    getLibraryMediaAssets()
  ]);

  const productImageItems = images.map((image) => {
    const metadata = readObject(image.metadata);
    const fileName = readString(metadata.originalFileName) || readString(metadata.fileName) || fileNameFromUrl(image.url);
    const productTitle = readProductTitle(image.product);

    return {
      id: image.id,
      kind: "image" as const,
      url: image.url,
      fileName,
      displayName: readString(metadata.displayName) || fileName,
      recommendedFileName: readString(metadata.recommendedFileName),
      alt: image.alt ?? readString(metadata.alt),
      title: readString(metadata.title),
      caption: readString(metadata.caption),
      description: readString(metadata.description),
      contentType: readString(metadata.mimeType) || "image",
      size: readNumber(metadata.size),
      productTitle,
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
        return {
          id: item.id || "",
          kind: "image" as const,
          url: item.url || "",
          fileName,
          displayName: readString(item.displayName) || fileName,
          recommendedFileName: readString(item.recommendedFileName),
          alt: readString(item.alt),
          title: readString(item.title),
          caption: readString(item.caption),
          description: readString(item.description),
          contentType: item.mimeType || item.contentType || "image",
          size: readNumber(item.size),
          productTitle,
          createdAt: product.createdAt,
          canonicalKey: getMediaCanonicalKey(item.url || ""),
          references: [{ type: "product" as const, label: productTitle, productId: product.id }]
        };
      });
  });

  const libraryItems = libraryAssets
    .filter((asset) => asset.kind === "image")
    .map((asset) => ({
      id: asset.id,
      kind: "image" as const,
      url: asset.url,
      fileName: asset.fileName || asset.originalFileName || fileNameFromUrl(asset.url),
      displayName: asset.displayName || asset.fileName || fileNameFromUrl(asset.url),
      recommendedFileName: asset.recommendedFileName,
      alt: asset.alt,
      title: asset.title,
      caption: asset.caption,
      description: asset.description,
      contentType: asset.mimeType || "image",
      size: readNumber(asset.size),
      productTitle: "独立媒体",
      createdAt: new Date(asset.createdAt),
      canonicalKey: getMediaCanonicalKey(asset.url),
      references: [{ type: "independent" as const, label: "独立媒体" }]
    }));

  const items = mergeAuditItems([...libraryItems, ...productImageItems, ...productMetadataItems])
    .sort((left, right) => left.audit.score - right.audit.score || right.createdAt.getTime() - left.createdAt.getTime());
  const selectedIssue = normalizeFilter(issue);
  const summary = summarize(items);
  const filteredItems = items.filter((item) => matchesFilter(item, selectedIssue));
  const selectedPage = clampPage(page);
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const currentPage = Math.min(selectedPage, totalPages);
  const pageStart = (currentPage - 1) * pageSize;

  return {
    items: filteredItems.slice(pageStart, pageStart + pageSize),
    summary,
    selectedIssue,
    page: currentPage,
    pageSize,
    totalPages,
    totalMatching: filteredItems.length
  };
}
