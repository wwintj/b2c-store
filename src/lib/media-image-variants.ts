import "server-only";

import { mkdir, rm, stat } from "fs/promises";
import path from "path";
import sharp from "sharp";
import { assertSafeUploadPath, getUploadBaseDir } from "@/lib/uploads/upload-security";

export const imageVariantWidths = {
  thumbnail: 320,
  card: 640,
  cover: 960,
  detail: 1200
} as const;

export type ImageVariantName = keyof typeof imageVariantWidths;
export type ImageVariant = {
  url: string;
  width: number;
  height: number;
  sizeBytes: number;
  format: "webp";
};
export type ImageOptimization = {
  original: {
    width: number;
    height: number;
    sizeBytes: number;
    format: string;
  };
  variants: Partial<Record<ImageVariantName, ImageVariant>>;
  generatedAt: string;
};
export type ImageUsage = ImageVariantName | "original";

const supportedRoots = ["/uploads/products/images/", "/uploads/blog/images/", "/uploads/media/images/"] as const;

function publicImagePath(url: string) {
  const cleanUrl = url.split("?")[0];
  if (!supportedRoots.some((root) => cleanUrl.startsWith(root)) || cleanUrl.includes("/variants/")) return null;
  const uploadBaseDir = path.resolve(getUploadBaseDir());
  const relativePath = cleanUrl.replace(/^\/+/, "");
  const absolutePath = assertSafeUploadPath(uploadBaseDir, path.resolve(uploadBaseDir, relativePath));
  return { cleanUrl, absolutePath, uploadBaseDir };
}

function extensionFormat(url: string) {
  return path.extname(url).slice(1).toLowerCase() || "unknown";
}

function eligibleVariantEntries(originalWidth: number) {
  const entries = Object.entries(imageVariantWidths) as Array<[ImageVariantName, number]>;
  const eligible = entries.filter(([, width]) => width <= originalWidth);
  if (eligible.length) return eligible;
  const smallest = entries[0];
  return smallest ? [[smallest[0], Math.max(1, originalWidth)]] as Array<[ImageVariantName, number]> : [];
}

export async function generateImageVariants(url: string): Promise<ImageOptimization | null> {
  const source = publicImagePath(url);
  if (!source || !["jpg", "jpeg", "png", "webp"].includes(extensionFormat(source.cleanUrl))) return null;

  const image = sharp(source.absolutePath, { animated: false });
  const [metadata, sourceStat] = await Promise.all([image.metadata(), stat(source.absolutePath)]);
  if (!metadata.width || !metadata.height) throw new Error("invalid_image_dimensions");

  const variantDir = assertSafeUploadPath(source.uploadBaseDir, path.join(path.dirname(source.absolutePath), "variants"));
  await mkdir(variantDir, { recursive: true });
  const fileBase = path.basename(source.cleanUrl, path.extname(source.cleanUrl));
  const publicDir = `${path.posix.dirname(source.cleanUrl)}/variants`;
  const variants: Partial<Record<ImageVariantName, ImageVariant>> = {};
  const eligibleVariants = eligibleVariantEntries(metadata.width);

  for (const [name, width] of eligibleVariants) {
    const fileName = `${fileBase}-${width}w.webp`;
    const outputPath = assertSafeUploadPath(variantDir, path.join(variantDir, fileName));
    await rm(outputPath, { force: true });
    try {
      const output = await sharp(source.absolutePath)
        .rotate()
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: 80 })
        .toFile(outputPath);
      variants[name] = {
        url: `${publicDir}/${fileName}`,
        width: output.width,
        height: output.height,
        sizeBytes: output.size,
        format: "webp"
      };
    } catch (error) {
      console.warn(`Failed to generate ${width}w image variant`, error);
    }
  }

  if (!Object.keys(variants).length) {
    throw new Error("image_variant_generation_failed");
  }

  return {
    original: {
      width: metadata.width,
      height: metadata.height,
      sizeBytes: sourceStat.size,
      format: metadata.format || extensionFormat(source.cleanUrl)
    },
    variants,
    generatedAt: new Date().toISOString()
  };
}

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export function readImageOptimization(value: unknown): ImageOptimization | null {
  const root = object(value);
  const candidate = object(root.imageOptimization ?? value);
  const variants = object(candidate.variants);
  const original = object(candidate.original);
  if (!Object.keys(variants).length) return null;

  const normalizedVariants: Partial<Record<ImageVariantName, ImageVariant>> = {};
  for (const name of Object.keys(imageVariantWidths) as ImageVariantName[]) {
    const variant = object(variants[name]);
    if (typeof variant.url === "string" && typeof variant.width === "number" && typeof variant.height === "number") {
      normalizedVariants[name] = {
        url: variant.url,
        width: variant.width,
        height: variant.height,
        sizeBytes: typeof variant.sizeBytes === "number" ? variant.sizeBytes : 0,
        format: "webp"
      };
    }
  }
  if (!Object.keys(normalizedVariants).length) return null;
  return {
    original: {
      width: typeof original.width === "number" ? original.width : 0,
      height: typeof original.height === "number" ? original.height : 0,
      sizeBytes: typeof original.sizeBytes === "number" ? original.sizeBytes : 0,
      format: typeof original.format === "string" ? original.format : "unknown"
    },
    variants: normalizedVariants,
    generatedAt: typeof candidate.generatedAt === "string" ? candidate.generatedAt : ""
  };
}

export function getOptimizedImageUrl(originalUrl: string, optimization: ImageOptimization | null | undefined, usage: ImageUsage) {
  if (!originalUrl || usage === "original" || !optimization) return originalUrl;
  const variants = optimization.variants;
  const order: Record<ImageVariantName, ImageVariantName[]> = {
    thumbnail: ["thumbnail", "card", "cover", "detail"],
    card: ["card", "cover", "detail", "thumbnail"],
    cover: ["cover", "detail", "card", "thumbnail"],
    detail: ["detail", "cover", "card", "thumbnail"]
  };
  return order[usage].map((name) => variants[name]?.url).find(Boolean) || originalUrl;
}

export function getOptimizedImageSrcSet(optimization: ImageOptimization | null | undefined) {
  if (!optimization) return undefined;
  const values = (Object.keys(imageVariantWidths) as ImageVariantName[])
    .map((name) => optimization.variants[name])
    .filter((variant): variant is ImageVariant => Boolean(variant))
    .filter((variant, index, list) => list.findIndex((item) => item.width === variant.width) === index)
    .sort((left, right) => left.width - right.width)
    .map((variant) => `${variant.url} ${variant.width}w`);
  return values.length ? values.join(", ") : undefined;
}
