import "server-only";

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { readImageOptimization, type ImageOptimization } from "@/lib/media-image-variants";
import { normalizeMediaLocalizedSeo, type MediaLocalizedSeo } from "@/lib/media-localized-seo";

export type LibraryMediaKind = "image" | "video" | "attachment";
export type LibraryMediaAsset = {
  id: string;
  kind: LibraryMediaKind;
  url: string;
  fileName: string;
  originalFileName: string;
  displayName: string;
  recommendedFileName: string;
  mimeType: string;
  size: number;
  alt: string;
  title: string;
  caption: string;
  description: string;
  localizedSeo: MediaLocalizedSeo;
  createdAt: string;
  imageOptimization: ImageOptimization | null;
};

const settingKey = "media_library_assets";

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function string(value: unknown) {
  return typeof value === "string" ? value : "";
}

function normalize(value: unknown): LibraryMediaAsset | null {
  const source = object(value);
  const kind = source.kind;
  if (typeof source.id !== "string" || typeof source.url !== "string" || (kind !== "image" && kind !== "video" && kind !== "attachment")) return null;
  return {
    id: source.id,
    kind,
    url: source.url,
    fileName: string(source.fileName),
    originalFileName: string(source.originalFileName),
    displayName: string(source.displayName) || string(source.originalFileName),
    recommendedFileName: string(source.recommendedFileName),
    mimeType: string(source.mimeType),
    size: Number.isFinite(Number(source.size)) ? Number(source.size) : 0,
    alt: string(source.alt),
    title: string(source.title),
    caption: string(source.caption),
    description: string(source.description),
    localizedSeo: normalizeMediaLocalizedSeo(source.localizedSeo),
    createdAt: string(source.createdAt) || new Date(0).toISOString(),
    imageOptimization: readImageOptimization(source.imageOptimization)
  };
}

export async function getLibraryMediaAssets() {
  const setting = await prisma.systemSetting.findUnique({ where: { key: settingKey }, select: { value: true } });
  const values = Array.isArray(setting?.value) ? setting.value : [];
  return values.flatMap((value) => {
    const asset = normalize(value);
    return asset ? [asset] : [];
  });
}

export async function saveLibraryMediaAssets(assets: LibraryMediaAsset[]) {
  const value = assets as unknown as Prisma.InputJsonValue;
  await prisma.systemSetting.upsert({
    where: { key: settingKey },
    update: { value, description: "Standalone public media library assets." },
    create: { key: settingKey, value, description: "Standalone public media library assets." }
  });
}

export async function addLibraryMediaAsset(asset: LibraryMediaAsset) {
  const assets = await getLibraryMediaAssets();
  await saveLibraryMediaAssets([asset, ...assets.filter((item) => item.id !== asset.id)]);
}

export async function updateLibraryMediaAsset(id: string, update: Partial<LibraryMediaAsset>) {
  const assets = await getLibraryMediaAssets();
  const current = assets.find((item) => item.id === id);
  if (!current) return null;
  const next = { ...current, ...update, id: current.id, kind: current.kind, url: current.url };
  await saveLibraryMediaAssets(assets.map((item) => item.id === id ? next : item));
  return next;
}

export async function removeLibraryMediaAsset(id: string) {
  const assets = await getLibraryMediaAssets();
  const current = assets.find((item) => item.id === id) ?? null;
  if (current) await saveLibraryMediaAssets(assets.filter((item) => item.id !== id));
  return current;
}
