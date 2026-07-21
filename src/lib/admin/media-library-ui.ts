import type { MediaItem, MediaKind, MediaProductOption, MediaReference, MediaSort } from "@/lib/admin/media-library";

export const MEDIA_LIBRARY_PAGE_SIZE = 28;

export type MediaSourceFilter = "all" | "independent" | "product" | "mixed";
export type MediaOptimizationFilter = "all" | "optimized" | "unoptimized";

export type MediaLibraryFilters = {
  kind: "all" | MediaKind;
  q: string;
  productId: string;
  source: MediaSourceFilter;
  optimization: MediaOptimizationFilter;
  sort: MediaSort;
  page: number;
};

export function getMediaCanonicalKey(urlOrPath: string) {
  const value = urlOrPath.trim();
  if (!value) return "";
  try {
    const url = new URL(value, "https://media.local");
    let pathname = url.pathname.replace(/\/{2,}/g, "/");
    try {
      pathname = decodeURI(pathname);
    } catch {
      // Keep the stable encoded pathname when malformed escapes are present.
    }
    return pathname || "/";
  } catch {
    return value.split(/[?#]/, 1)[0].replace(/\/{2,}/g, "/");
  }
}

function uniqueReferences<T extends MediaReference>(references: T[]): T[] {
  const seen = new Set<string>();
  return references.filter((reference) => {
    const key = `${reference.type}:${reference.productId ?? reference.label}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function mediaReferenceSummary(references: MediaReference[]) {
  const independent = references.some((reference) => reference.type === "independent");
  const products = uniqueReferences(references.filter((reference) => reference.type === "product"));
  if (independent && products.length === 1) return `独立媒体 + ${products[0].label}`;
  if (independent && products.length > 1) return `独立媒体 + ${products.length} 个产品`;
  if (independent) return "独立媒体";
  if (products.length === 1) return products[0].label;
  if (products.length > 1) return `被 ${products.length} 个产品使用`;
  return "未关联";
}

export function mergeMediaItems(items: MediaItem[]) {
  const grouped = new Map<string, MediaItem>();
  for (const item of items) {
    if (!item.canonicalKey) continue;
    const current = grouped.get(item.canonicalKey);
    if (!current) {
      grouped.set(item.canonicalKey, item);
      continue;
    }
    const references = uniqueReferences([...current.references, ...item.references]);
    const reliableReferences = current.source === "library"
      ? uniqueReferences([...current.reliableReferences, ...(item.libraryMediaId === current.id ? item.reliableReferences : [])])
      : item.source === "library"
        ? uniqueReferences([...item.reliableReferences, ...(current.libraryMediaId === item.id ? current.reliableReferences : [])])
        : current.id === item.id
          ? uniqueReferences([...current.reliableReferences, ...item.reliableReferences])
          : current.reliableReferences;
    const productReference = references.find((reference) => reference.type === "product");
    grouped.set(item.canonicalKey, {
      ...current,
      displayName: current.displayName || item.displayName,
      originalFileName: current.originalFileName || item.originalFileName,
      recommendedFileName: current.recommendedFileName || item.recommendedFileName,
      alt: current.alt || item.alt,
      title: current.title || item.title,
      caption: current.caption || item.caption,
      description: current.description || item.description,
      localizedSeo: current.source === "library"
        ? current.localizedSeo
        : Object.keys(current.localizedSeo).length ? current.localizedSeo : item.localizedSeo,
      libraryMediaId: current.libraryMediaId || item.libraryMediaId,
      contentType: current.contentType || item.contentType,
      size: current.size ?? item.size,
      imageOptimization: current.imageOptimization || item.imageOptimization,
      productId: productReference?.productId ?? "",
      productTitle: mediaReferenceSummary(references),
      references,
      reliableReferences,
      sourceFlags: {
        independentMedia: current.sourceFlags.independentMedia || item.sourceFlags.independentMedia,
        productImage: current.sourceFlags.productImage || item.sourceFlags.productImage,
        productMetadata: current.sourceFlags.productMetadata || item.sourceFlags.productMetadata
      }
    });
  }
  return Array.from(grouped.values());
}

type QueryValue = string | string[] | number | undefined;

function firstValue(value: QueryValue) {
  if (Array.isArray(value)) return value[0] ?? "";
  return String(value ?? "");
}

function parsePage(value: QueryValue) {
  const raw = firstValue(value).trim();
  if (!/^[1-9]\d*$/.test(raw)) return 1;
  const page = Number(raw);
  return Number.isSafeInteger(page) ? page : 1;
}

export function parseMediaLibraryFilters(
  input: Partial<Record<keyof MediaLibraryFilters | "query", QueryValue>>,
  validProductIds?: ReadonlySet<string>
): MediaLibraryFilters {
  const rawKind = firstValue(input.kind).trim();
  const kind = (["image", "video", "attachment"] as const).includes(rawKind as MediaKind)
    ? rawKind as MediaKind
    : "all";
  const rawSource = firstValue(input.source).trim();
  const source = (["independent", "product", "mixed"] as const).includes(rawSource as Exclude<MediaSourceFilter, "all">)
    ? rawSource as MediaSourceFilter
    : "all";
  const rawOptimization = firstValue(input.optimization).trim();
  const parsedOptimization = (["optimized", "unoptimized"] as const).includes(rawOptimization as Exclude<MediaOptimizationFilter, "all">)
    ? rawOptimization as MediaOptimizationFilter
    : "all";
  const rawSort = firstValue(input.sort).trim();
  const sort = (["oldest", "size_desc", "size_asc"] as const).includes(rawSort as Exclude<MediaSort, "latest">)
    ? rawSort as MediaSort
    : "latest";
  const candidateProductId = firstValue(input.productId).trim();

  return {
    kind,
    q: firstValue(input.q ?? input.query).trim().slice(0, 100),
    productId: validProductIds && !validProductIds.has(candidateProductId) ? "" : candidateProductId,
    source,
    optimization: kind === "video" || kind === "attachment" ? "all" : parsedOptimization,
    sort,
    page: parsePage(input.page)
  };
}

export function buildMediaLibraryHref(
  filters: MediaLibraryFilters,
  overrides: Partial<MediaLibraryFilters> = {}
) {
  const next = parseMediaLibraryFilters({ ...filters, ...overrides });
  const params = new URLSearchParams();
  if (next.kind !== "all") params.set("kind", next.kind);
  if (next.q) params.set("q", next.q);
  if (next.productId) params.set("productId", next.productId);
  if (next.source !== "all") params.set("source", next.source);
  if (next.optimization !== "all") params.set("optimization", next.optimization);
  if (next.sort !== "latest") params.set("sort", next.sort);
  if (next.page > 1) params.set("page", String(next.page));
  const query = params.toString();
  return `/admin/media${query ? `?${query}` : ""}`;
}

export function safeMediaLibraryReturnTo(value: string) {
  if (!value) return "/admin/media";
  try {
    const url = new URL(value, "https://admin.local");
    if (url.origin !== "https://admin.local" || url.pathname !== "/admin/media") return "/admin/media";
    return buildMediaLibraryHref(parseMediaLibraryFilters(Object.fromEntries(url.searchParams.entries())));
  } catch {
    return "/admin/media";
  }
}

export function withMediaLibraryFeedback(returnTo: string, key: "deleted" | "error", value: string) {
  const url = new URL(safeMediaLibraryReturnTo(returnTo), "https://admin.local");
  url.searchParams.delete(key === "deleted" ? "error" : "deleted");
  url.searchParams.set(key, value);
  return `${url.pathname}?${url.searchParams.toString()}`;
}

export function matchesMediaQuery(item: MediaItem, query: string) {
  if (!query) return true;
  const normalized = query.toLocaleLowerCase();
  return [
    item.fileName,
    item.originalFileName,
    item.displayName,
    item.recommendedFileName,
    item.alt,
    item.title,
    item.caption,
    item.description,
    item.productTitle,
    ...item.references.map((reference) => reference.label)
  ].join("\n").toLocaleLowerCase().includes(normalized);
}

export function matchesMediaSource(item: MediaItem, source: MediaSourceFilter) {
  if (source === "all") return true;
  const hasProductReference = item.references.some((reference) => reference.type === "product");
  if (source === "independent") return item.sourceFlags.independentMedia && !hasProductReference;
  if (source === "product") return !item.sourceFlags.independentMedia && hasProductReference;
  return item.sourceFlags.independentMedia && hasProductReference;
}

export function matchesMediaOptimization(item: MediaItem, optimization: MediaOptimizationFilter) {
  if (optimization === "all") return true;
  if (item.kind !== "image") return false;
  return optimization === "optimized" ? item.imageOptimization !== null : item.imageOptimization === null;
}

export function sortMediaItems(items: MediaItem[], sort: MediaSort) {
  return [...items].sort((left, right) => {
    if (sort === "oldest") return left.createdAt.getTime() - right.createdAt.getTime();
    if (sort === "size_desc") {
      return (right.size ?? -1) - (left.size ?? -1) || right.createdAt.getTime() - left.createdAt.getTime();
    }
    if (sort === "size_asc") {
      const leftSize = left.size ?? Number.MAX_SAFE_INTEGER;
      const rightSize = right.size ?? Number.MAX_SAFE_INTEGER;
      return leftSize - rightSize || right.createdAt.getTime() - left.createdAt.getTime();
    }
    return right.createdAt.getTime() - left.createdAt.getTime();
  });
}

function matchesProduct(item: MediaItem, productId: string) {
  return !productId || item.references.some((reference) => reference.productId === productId);
}

export function buildMediaProductOptions(items: MediaItem[]): MediaProductOption[] {
  const products = new Map<string, MediaProductOption>();
  for (const item of items) {
    const seen = new Set<string>();
    for (const reference of item.references) {
      if (reference.type !== "product" || !reference.productId || seen.has(reference.productId)) continue;
      seen.add(reference.productId);
      const current = products.get(reference.productId);
      if (current) current.count += 1;
      else products.set(reference.productId, { productId: reference.productId, productTitle: reference.label, count: 1 });
    }
  }
  return [...products.values()].sort((left, right) => left.productTitle.localeCompare(right.productTitle, "zh-Hans-CN"));
}

export function createMediaLibraryView(items: MediaItem[], filters: MediaLibraryFilters) {
  const withoutKind = items
    .filter((item) => matchesMediaQuery(item, filters.q))
    .filter((item) => matchesProduct(item, filters.productId))
    .filter((item) => matchesMediaSource(item, filters.source))
    .filter((item) => matchesMediaOptimization(item, filters.optimization));
  const counts = {
    all: withoutKind.length,
    image: withoutKind.filter((item) => item.kind === "image").length,
    video: withoutKind.filter((item) => item.kind === "video").length,
    attachment: withoutKind.filter((item) => item.kind === "attachment").length
  };
  const filteredItems = sortMediaItems(
    filters.kind === "all" ? withoutKind : withoutKind.filter((item) => item.kind === filters.kind),
    filters.sort
  );
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / MEDIA_LIBRARY_PAGE_SIZE));
  const page = Math.min(filters.page, totalPages);
  const pageItems = filteredItems.slice(
    (page - 1) * MEDIA_LIBRARY_PAGE_SIZE,
    page * MEDIA_LIBRARY_PAGE_SIZE
  );

  return {
    items: filteredItems,
    pageItems,
    counts,
    totalCount: items.length,
    filteredCount: filteredItems.length,
    totalPages,
    page
  };
}

export function mediaKindLabel(kind: MediaKind) {
  return kind === "image" ? "图片" : kind === "video" ? "视频" : "附件";
}
