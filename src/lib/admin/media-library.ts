import { unstable_noStore as noStore } from "next/cache";
import { prisma } from "@/lib/prisma";

export type MediaKind = "image" | "video" | "attachment";

export type MediaItem = {
  id: string;
  kind: MediaKind;
  url: string;
  fileName: string;
  displayName: string;
  alt: string;
  title: string;
  caption: string;
  description: string;
  contentType: string;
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

export async function getMediaLibrary(kind?: string) {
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
  const imageItems: MediaItem[] = images.map((image) => {
    const metadata = readMetadata(image.metadata);
    const fileName = fileNameFromUrl(image.url);
    const displayName = String(metadata.displayName ?? fileName);

    return {
      id: image.id,
      kind: "image",
      url: image.url,
      fileName,
      displayName,
      alt: image.alt ?? String(metadata.alt ?? ""),
      title: String(metadata.title ?? ""),
      caption: String(metadata.caption ?? ""),
      description: String(metadata.description ?? ""),
      contentType: "image",
      productId: image.productId,
      productTitle: readProductTitle(image.product),
      createdAt: image.createdAt
    };
  });
  const metadataItems: MediaItem[] = products.flatMap((product) => {
    const metadata = readMetadata(product.metadata);
    const media = Array.isArray(metadata.media) ? (metadata.media as MediaMetadata[]) : [];

    return media
      .filter((item) => item.id && item.url && item.kind)
      .map((item) => {
        const fileName = item.fileName || fileNameFromUrl(item.url || "");
        const displayName = item.displayName || fileName;

        return {
          id: item.id || "",
          kind: item.kind as MediaKind,
          url: item.url || "",
          fileName,
          displayName,
          alt: item.alt || "",
          title: item.title || "",
          caption: item.caption || "",
          description: item.description || "",
          contentType: item.contentType || "",
          productId: product.id,
          productTitle: readProductTitle(product),
          createdAt: product.createdAt
        };
      });
  });
  const allItems = [...imageItems, ...metadataItems].sort(
    (left, right) => right.createdAt.getTime() - left.createdAt.getTime()
  );

  return kind && kind !== "all" ? allItems.filter((item) => item.kind === kind) : allItems;
}

export async function getMediaItem(kind: MediaKind, id: string) {
  const items = await getMediaLibrary(kind);
  return items.find((item) => item.id === id && item.kind === kind) ?? null;
}
