import "server-only";

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  addMediaAssetToCollection,
  removeMediaAssetFromCollection,
  runMediaAssetMutationWithRetry,
  updateMediaAssetInCollection
} from "@/lib/admin/media-asset-mutation";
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

type MediaAssetMutationResult<T> = { assets: LibraryMediaAsset[]; result: T };

export async function mutateLibraryMediaAssets<T>(
  mutate: (assets: LibraryMediaAsset[]) => MediaAssetMutationResult<T>
) {
  return runMediaAssetMutationWithRetry(() => prisma.$transaction(async (tx) => {
    const setting = await tx.systemSetting.findUnique({ where: { key: settingKey }, select: { value: true } });
    const current = (Array.isArray(setting?.value) ? setting.value : []).flatMap((value) => {
      const asset = normalize(value);
      return asset ? [asset] : [];
    });
    const mutation = mutate(current);
    const uniqueAssets = Array.from(new Map(mutation.assets.map((asset) => [asset.id, asset])).values());
    await tx.systemSetting.upsert({
      where: { key: settingKey },
      update: { value: uniqueAssets as unknown as Prisma.InputJsonValue, description: "Standalone public media library assets." },
      create: { key: settingKey, value: uniqueAssets as unknown as Prisma.InputJsonValue, description: "Standalone public media library assets." }
    });
    return mutation.result;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }));
}

export async function saveLibraryMediaAssets(assets: LibraryMediaAsset[]) {
  await mutateLibraryMediaAssets(() => ({ assets, result: undefined }));
}

export async function addLibraryMediaAsset(asset: LibraryMediaAsset) {
  return mutateLibraryMediaAssets((assets) => ({ assets: addMediaAssetToCollection(assets, asset), result: asset }));
}

export async function updateLibraryMediaAsset(id: string, update: Partial<LibraryMediaAsset>) {
  return mutateLibraryMediaAssets((assets) => {
    const current = assets.find((item) => item.id === id);
    const mutation = updateMediaAssetInCollection(assets, id, current ? {
      ...update,
      kind: current.kind,
      url: current.url
    } : update);
    return { assets: mutation.assets, result: mutation.item };
  });
}

export async function removeLibraryMediaAsset(id: string) {
  return mutateLibraryMediaAssets((assets) => {
    const mutation = removeMediaAssetFromCollection(assets, id);
    return { assets: mutation.assets, result: mutation.item };
  });
}
