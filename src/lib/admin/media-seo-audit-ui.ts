import type { Locale } from "@/i18n/routing";
import type { MediaSeoIssueType, MediaSeoStatus } from "@/lib/media-seo-quality";

export type MediaSeoSourceFilter = "all" | "library" | "productImage" | "productMetadata" | "mixed";
export type MediaSeoStatusFilter = "all" | MediaSeoStatus;
export type MediaSeoIssueFilter = "all" | MediaSeoIssueType;
export type MediaSeoDeliveryFilter = "all" | "optimized" | "incomplete" | "missing";
export type MediaSeoSort = "worst" | "best" | "newest" | "oldest" | "largest" | "smallest";

export type MediaSeoAuditFilters = {
  q: string;
  productId: string;
  source: MediaSeoSourceFilter;
  status: MediaSeoStatusFilter;
  issue: MediaSeoIssueFilter;
  delivery: MediaSeoDeliveryFilter;
  locale: Locale;
  sort: MediaSeoSort;
  page: number;
  pageSize: 10 | 20 | 50;
  open: string;
};

export const mediaSeoIssueOptions: MediaSeoIssueType[] = [
  "missing-alt",
  "missing-title",
  "missing-caption",
  "missing-description",
  "bad-file-name",
  "large-file",
  "format",
  "missing-optimized-variants",
  "incomplete-responsive-variants",
  "missing-webp-variants",
  "large-optimized-variant",
  "original-large-but-optimized"
];

const sourceValues = new Set<MediaSeoSourceFilter>(["all", "library", "productImage", "productMetadata", "mixed"]);
const statusValues = new Set<MediaSeoStatusFilter>(["all", "poor", "needs_attention", "good"]);
const issueValues = new Set<MediaSeoIssueFilter>(["all", ...mediaSeoIssueOptions]);
const deliveryValues = new Set<MediaSeoDeliveryFilter>(["all", "optimized", "incomplete", "missing"]);
const sortValues = new Set<MediaSeoSort>(["worst", "best", "newest", "oldest", "largest", "smallest"]);
const pageSizeValues = new Set([10, 20, 50]);

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export function normalizeMediaSeoAuditPage(value: unknown) {
  const page = Number.parseInt(text(value) || "1", 10);
  return Number.isFinite(page) && page > 0 ? page : 1;
}

export function parseMediaSeoAuditFilters(
  input: Record<string, unknown>,
  enabledLocales: Locale[],
  defaultLocale: Locale
): MediaSeoAuditFilters {
  const source = text(input.source) as MediaSeoSourceFilter;
  const status = text(input.status) as MediaSeoStatusFilter;
  const issue = text(input.issue) as MediaSeoIssueFilter;
  const delivery = text(input.delivery) as MediaSeoDeliveryFilter;
  const sort = text(input.sort) as MediaSeoSort;
  const locale = text(input.locale) as Locale;
  const parsedPageSize = Number.parseInt(text(input.pageSize) || "20", 10);
  return {
    q: text(input.q).slice(0, 100),
    productId: text(input.productId).slice(0, 100),
    source: sourceValues.has(source) ? source : "all",
    status: statusValues.has(status) ? status : "all",
    issue: issueValues.has(issue) ? issue : "all",
    delivery: deliveryValues.has(delivery) ? delivery : "all",
    locale: enabledLocales.includes(locale) ? locale : defaultLocale,
    sort: sortValues.has(sort) ? sort : "worst",
    page: normalizeMediaSeoAuditPage(input.page),
    pageSize: (pageSizeValues.has(parsedPageSize) ? parsedPageSize : 20) as 10 | 20 | 50,
    open: text(input.open).slice(0, 500)
  };
}

const pageResetKeys = new Set<keyof MediaSeoAuditFilters>([
  "q", "productId", "source", "status", "issue", "delivery", "locale", "sort", "pageSize"
]);

export function buildMediaSeoAuditHref(
  filters: MediaSeoAuditFilters,
  overrides: Partial<MediaSeoAuditFilters> = {}
) {
  const next = { ...filters, ...overrides };
  if (!("page" in overrides) && Object.keys(overrides).some((key) => pageResetKeys.has(key as keyof MediaSeoAuditFilters))) {
    next.page = 1;
    if (!("open" in overrides)) next.open = "";
  }
  const params = new URLSearchParams();
  if (next.q) params.set("q", next.q);
  if (next.productId) params.set("productId", next.productId);
  if (next.source !== "all") params.set("source", next.source);
  if (next.status !== "all") params.set("status", next.status);
  if (next.issue !== "all") params.set("issue", next.issue);
  if (next.delivery !== "all") params.set("delivery", next.delivery);
  params.set("locale", next.locale);
  if (next.sort !== "worst") params.set("sort", next.sort);
  if (next.page > 1) params.set("page", String(next.page));
  if (next.pageSize !== 20) params.set("pageSize", String(next.pageSize));
  if (next.open) params.set("open", next.open);
  const query = params.toString();
  return `/admin/media/seo-audit${query ? `?${query}` : ""}`;
}

export function buildMediaSeoAuditResultsHref(
  filters: MediaSeoAuditFilters,
  overrides: Partial<MediaSeoAuditFilters> = {}
) {
  return `${buildMediaSeoAuditHref(filters, overrides)}#media-seo-results`;
}

type ToggleableMediaSeoFilter = "status" | "issue" | "delivery";

export function toggleMediaSeoAuditFilter<K extends ToggleableMediaSeoFilter>(
  filters: MediaSeoAuditFilters,
  key: K,
  value: MediaSeoAuditFilters[K]
): Partial<MediaSeoAuditFilters> {
  return {
    [key]: filters[key] === value ? "all" : value,
    page: 1,
    open: ""
  } as Partial<MediaSeoAuditFilters>;
}

export function hasActiveMediaSeoAdvancedFilters(filters: MediaSeoAuditFilters) {
  return Boolean(filters.q)
    || Boolean(filters.productId)
    || filters.source !== "all"
    || filters.status !== "all"
    || filters.issue !== "all"
    || filters.delivery !== "all"
    || filters.sort !== "worst"
    || filters.pageSize !== 20;
}

export function countActiveMediaSeoAdvancedFilters(filters: MediaSeoAuditFilters) {
  return [
    Boolean(filters.q),
    Boolean(filters.productId),
    filters.source !== "all",
    filters.status !== "all",
    filters.issue !== "all",
    filters.delivery !== "all",
    filters.sort !== "worst",
    filters.pageSize !== 20
  ].filter(Boolean).length;
}

export function buildMediaSeoAuditReturnTo(filters: MediaSeoAuditFilters) {
  return buildMediaSeoAuditHref(filters);
}

export function safeMediaSeoAuditReturnTo(value: unknown) {
  const candidate = text(value);
  if (!candidate.startsWith("/admin/media/seo-audit")) return "";
  const suffix = candidate.slice("/admin/media/seo-audit".length);
  if (suffix && !suffix.startsWith("?") && !suffix.startsWith("#")) return "";
  if (candidate.startsWith("//") || /^(?:javascript|data|file):/i.test(candidate)) return "";
  return candidate;
}

export function mediaSeoStatusLabel(status: MediaSeoStatus) {
  if (status === "good") return "良好";
  if (status === "needs_attention") return "需关注";
  return "较差";
}

export function mediaSeoIssueLabel(issue: MediaSeoIssueType) {
  const labels: Record<MediaSeoIssueType, string> = {
    "missing-alt": "缺少 ALT",
    "missing-title": "缺少标题",
    "missing-caption": "缺少说明",
    "missing-description": "缺少描述",
    "bad-file-name": "真实文件名问题",
    "large-file": "原图过大",
    format: "原图格式可优化",
    "missing-optimized-variants": "缺少优化图",
    "incomplete-responsive-variants": "优化图不完整",
    "missing-webp-variants": "缺少 WebP",
    "large-optimized-variant": "优化图过大",
    "original-large-but-optimized": "原图大但已优化"
  };
  return labels[issue];
}

export function mediaSeoSourceLabel(source: Exclude<MediaSeoSourceFilter, "all" | "mixed">) {
  if (source === "library") return "独立媒体";
  if (source === "productImage") return "产品图片";
  return "产品 Metadata 图片";
}
