import { lstat, realpath, unlink } from "fs/promises";
import path from "path";

type JsonRecord = Record<string, unknown>;

export type ProductFileSnapshot = {
  images: Array<{ id: string; url: string; metadata: unknown }>;
  metadata: unknown;
};

export type ProductFileGroup = {
  key: string;
  urls: string[];
  sharedMedia: boolean;
  libraryMediaId?: string;
};

export type ProductFileAnalysis = {
  groups: ProductFileGroup[];
  localCandidateUrls: string[];
  sharedMediaReferences: number;
};

function object(value: unknown): JsonRecord {
  return value && typeof value === "object" && !Array.isArray(value) ? value as JsonRecord : {};
}

function string(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function productUploadUrl(value: unknown) {
  const raw = string(value).split(/[?#]/, 1)[0];
  if (!raw?.startsWith("/uploads/products/")) return "";
  try {
    return decodeURIComponent(raw);
  } catch {
    return "";
  }
}

function optimizationUrls(metadata: unknown) {
  const root = object(metadata);
  const optimization = object(root.imageOptimization ?? root);
  const variants = object(optimization.variants);
  return Object.values(variants).flatMap((value) => {
    const url = productUploadUrl(object(value).url);
    return url ? [url] : [];
  });
}

function mediaItems(metadata: unknown) {
  const media = object(metadata).media;
  return Array.isArray(media) ? media.map(object) : [];
}

export function collectProductFileGroups(snapshot: ProductFileSnapshot): ProductFileAnalysis {
  const groups: ProductFileGroup[] = [];
  for (const image of snapshot.images) {
    const metadata = object(image.metadata);
    const urls = Array.from(new Set([productUploadUrl(image.url), ...optimizationUrls(metadata)].filter(Boolean)));
    const libraryMediaId = string(metadata.libraryMediaId);
    const sharedMedia = metadata.source === "mediaLibrary" || Boolean(libraryMediaId);
    if (!urls.length && !sharedMedia) continue;
    groups.push({
      key: `image:${image.id}`,
      urls,
      sharedMedia,
      libraryMediaId: libraryMediaId || undefined
    });
  }
  for (const [index, media] of mediaItems(snapshot.metadata).entries()) {
    const url = productUploadUrl(media.url);
    const libraryMediaId = string(media.libraryMediaId);
    const sharedMedia = media.source === "mediaLibrary" || Boolean(libraryMediaId);
    if (!url && !sharedMedia) continue;
    groups.push({
      key: `media:${string(media.id) || index}`,
      urls: url ? [url] : [],
      sharedMedia,
      libraryMediaId: libraryMediaId || undefined
    });
  }
  const sharedUrls = new Set(groups.filter((group) => group.sharedMedia).flatMap((group) => group.urls));
  return {
    groups,
    localCandidateUrls: Array.from(new Set(
      groups
        .filter((group) => !group.sharedMedia)
        .flatMap((group) => group.urls)
        .filter((url) => !sharedUrls.has(url))
    )),
    sharedMediaReferences: groups.filter((group) => group.sharedMedia).length
  };
}

export function classifyProductFileGroups(analysis: ProductFileAnalysis, referencedUrls: Set<string>) {
  const deletableUrls = new Set<string>();
  const skippedUrls = new Set<string>();
  const sharedUrls = new Set(analysis.groups.filter((group) => group.sharedMedia).flatMap((group) => group.urls));
  for (const group of analysis.groups) {
    if (group.sharedMedia || group.urls.some((url) => sharedUrls.has(url) || referencedUrls.has(url))) {
      group.urls.forEach((url) => skippedUrls.add(url));
      continue;
    }
    group.urls.forEach((url) => deletableUrls.add(url));
  }
  return { deletableUrls: Array.from(deletableUrls), skippedUrls: Array.from(skippedUrls) };
}

export function resolveSafeProductUploadPath(url: string, uploadBaseDir: string) {
  const normalizedUrl = productUploadUrl(url);
  if (!normalizedUrl) return null;
  const productsDir = path.resolve(uploadBaseDir, "uploads", "products");
  const relativeUrl = normalizedUrl.replace(/^\/uploads\/products\//, "");
  const targetPath = path.resolve(productsDir, relativeUrl);
  const relativePath = path.relative(productsDir, targetPath);
  if (!relativePath || relativePath.startsWith("..") || path.isAbsolute(relativePath)) return null;
  return { productsDir, targetPath };
}

export type ProductFileCleanupResult = {
  deleted: string[];
  missing: string[];
  skipped: Array<{ url: string; reason: string }>;
  failed: Array<{ url: string; code: string }>;
};

export async function deleteSafeProductFiles(urls: string[], uploadBaseDir: string): Promise<ProductFileCleanupResult> {
  const result: ProductFileCleanupResult = { deleted: [], missing: [], skipped: [], failed: [] };
  let realProductsDir: string;
  try {
    realProductsDir = await realpath(path.resolve(uploadBaseDir, "uploads", "products"));
  } catch {
    return {
      ...result,
      skipped: urls.map((url) => ({ url, reason: "product_upload_root_missing" }))
    };
  }

  for (const url of Array.from(new Set(urls))) {
    const safePath = resolveSafeProductUploadPath(url, uploadBaseDir);
    if (!safePath) {
      result.skipped.push({ url, reason: "unsafe_path" });
      continue;
    }
    try {
      const info = await lstat(safePath.targetPath);
      if (info.isSymbolicLink() || !info.isFile()) {
        result.skipped.push({ url, reason: "not_regular_file" });
        continue;
      }
      const realTarget = await realpath(safePath.targetPath);
      const relative = path.relative(realProductsDir, realTarget);
      if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) {
        result.skipped.push({ url, reason: "symlink_escape" });
        continue;
      }
      await unlink(realTarget);
      result.deleted.push(url);
    } catch (error) {
      const code = error && typeof error === "object" && "code" in error && typeof error.code === "string"
        ? error.code
        : "unknown_error";
      if (code === "ENOENT") result.missing.push(url);
      else result.failed.push({ url, code });
    }
  }
  return result;
}
