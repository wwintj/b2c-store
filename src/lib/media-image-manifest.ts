import "server-only";

import type { Prisma } from "@prisma/client";
import { unstable_noStore as noStore } from "next/cache";
import { prisma } from "@/lib/prisma";
import { readImageOptimization, type ImageOptimization } from "@/lib/media-image-variants";

const settingKey = "media_image_variants";

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export async function getMediaImageManifest() {
  noStore();
  try {
    const setting = await prisma.systemSetting.findUnique({ where: { key: settingKey }, select: { value: true } });
    const source = object(setting?.value);
    return Object.fromEntries(Object.entries(source).flatMap(([url, value]) => {
      const optimization = readImageOptimization(value);
      return optimization ? [[url, optimization]] : [];
    })) as Record<string, ImageOptimization>;
  } catch {
    return {};
  }
}

export async function saveMediaImageManifestEntry(url: string, optimization: ImageOptimization) {
  const current = await prisma.systemSetting.findUnique({ where: { key: settingKey }, select: { value: true } });
  const value = { ...object(current?.value), [url]: optimization } as Prisma.InputJsonValue;
  await prisma.systemSetting.upsert({
    where: { key: settingKey },
    update: { value, description: "Maps original public image URLs to generated responsive variants." },
    create: { key: settingKey, value, description: "Maps original public image URLs to generated responsive variants." }
  });
}

export async function removeMediaImageManifestEntry(url: string) {
  const current = await prisma.systemSetting.findUnique({ where: { key: settingKey }, select: { value: true } });
  const value = object(current?.value);
  if (!(url in value)) return;
  delete value[url];
  await prisma.systemSetting.update({ where: { key: settingKey }, data: { value: value as Prisma.InputJsonValue } });
}
