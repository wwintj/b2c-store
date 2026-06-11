import { stat } from "fs/promises";
import path from "path";
import { unstable_noStore as noStore } from "next/cache";
import { prisma } from "@/lib/prisma";

export type MediaKind = "image" | "video" | "attachment";

export type MediaItem = {
  id: string;
  kind: MediaKind;
  url: string;
  publicUrl: string;
  fileName: string;
  displayName: string;
  alt: string;
  title: string;
  caption: string;
  description: string;
  contentType: string;
  size: number | null;
  productId: string;
  productTitle: string;
  createdAt: Date;
};

type MediaMetadata = {
  id?: string;
  kind?: MediaKind;
  url?: string;
  fileName?: string;
  displayName?: string;
  alt?: string;
  title?: string;
  caption?: string;
  description?: string;
  contentType?: string;
  size?: number;
};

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

function readMetadata(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function fileNameFromUrl(url: string) {
  return decodeURIComponent(url.split("/").pop() ?? url);
}

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function getUploadBaseDir() {
  return process.env.UPLOAD_BASE_DIR || "/var/lib/b2c-store";
}

function getPublicUploadPath(url: string) {
  if (!url.startsWith("/uploads/products/")) {
    return null;
  }

  const uploadBaseDir = path.resolve(getUploadBaseDir());
  const productsDir = path.resolve(uploadBaseDir, "uploads", "products");
  const targetPath = path.resolve(productsDir, url.replace(/^\/uploads\/products\//, ""));
  const relativePath = path.relative(productsDir, targetPath);

  return relativePath && !relativePath.startsWith("..") && !path.isAbsolute(relativePath)
    ? targetPath
    : null;
}

async function readFileSize(url: string, fallbackSize?: number) {
  if (typeof fallbackSize === "number" && Number.isFinite(fallbackSize) && fallbackSize >= 0) {
    return fallbackSize;
  }

  const targetPath = getPublicUploadPath(url);
  if (!targetPath) {
    return null;
  }

  try {
    const fileStat = await stat(targetPath);
    return fileStat.size;
  } catch {
    return null;
  }
}

function matchesQuery(item: MediaItem, query: string) {
  if (!query) {
    return true;
  }

  const haystack = [
    item.fileName,
    item.displayName,
    item.alt,
    item.title,
    item.caption,
    item.productTitle
  ]
    .join("\n")
    .toLowerCase();

  return haystack.includes(query);
}

export async function getMediaLibrary({
  kind,
  query
}: {
  kind?: string;
  query?: string;
} = {}) {
  noStore();

  const [images, products] = await Promise.all([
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
      include: {
        translations: true
      },
      orderBy: {
        createdAt: "desc"
      }
    })
  ]);
  const imageItems = await Promise.all(
    images.map(async (image) => {
      const metadata = readMetadata(image.metadata);
      const fileName = fileNameFromUrl(image.url);
      const displayName = readString(metadata.displayName) || fileName;

      return {
        id: image.id,
        kind: "image" as const,
        url: image.url,
        publicUrl: image.url,
        fileName,
        displayName,
        alt: image.alt ?? readString(metadata.alt),
        title: readString(metadata.title),
        caption: readString(metadata.caption),
        description: readString(metadata.description),
        contentType: "image",
        size: await readFileSize(image.url, Number(metadata.size)),
        productId: image.productId,
        productTitle: readProductTitle(image.product),
        createdAt: image.createdAt
      } satisfies MediaItem;
    })
  );
  const metadataItems = await Promise.all(
    products.flatMap((product) => {
      const metadata = readMetadata(product.metadata);
      const media = Array.isArray(metadata.media) ? (metadata.media as MediaMetadata[]) : [];

      return media
        .filter((item) => item.id && item.url && item.kind)
        .map(async (item) => {
          const fileName = item.fileName || fileNameFromUrl(item.url || "");
          const displayName = readString(item.displayName) || fileName;

          return {
            id: item.id || "",
            kind: item.kind as MediaKind,
            url: item.url || "",
            publicUrl: item.url || "",
            fileName,
            displayName,
            alt: readString(item.alt),
            title: readString(item.title),
            caption: readString(item.caption),
            description: readString(item.description),
            contentType: item.contentType || "",
            size: await readFileSize(item.url || "", item.size),
            productId: product.id,
            productTitle: readProductTitle(product),
            createdAt: product.createdAt
          } satisfies MediaItem;
        });
    })
  );
  const normalizedQuery = query?.trim().toLowerCase() ?? "";
  const allItems = [...imageItems, ...metadataItems]
    .filter((item) => (kind && kind !== "all" ? item.kind === kind : true))
    .filter((item) => matchesQuery(item, normalizedQuery))
    .sort(
    (left, right) => right.createdAt.getTime() - left.createdAt.getTime()
  );

  return allItems;
}

export async function getMediaItem(kind: MediaKind, id: string) {
  const items = await getMediaLibrary({ kind });
  return items.find((item) => item.id === id && item.kind === kind) ?? null;
}
