"use server";

import { unlink } from "fs/promises";
import path from "path";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { generateImageVariants } from "@/lib/media-image-variants";
import { saveMediaImageManifestEntry } from "@/lib/media-image-manifest";

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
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

async function deletePublicUpload(url: string) {
  const targetPath = getPublicUploadPath(url);
  if (!targetPath) {
    return;
  }

  try {
    await unlink(targetPath);
  } catch {
    // Missing files should not block media cleanup.
  }
}

function readMetadata(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function isMediaKind(value: string) {
  return value === "image" || value === "video" || value === "attachment";
}

function mediaRouteKind(value: string) {
  if (value === "image") {
    return "images";
  }

  if (value === "video") {
    return "videos";
  }

  return "attachments";
}

export async function updateMedia(formData: FormData) {
  const kind = text(formData.get("kind"));
  const id = text(formData.get("id"));
  if (!isMediaKind(kind)) {
    redirect("/admin/media?error=not_found");
  }
  await requireSuperAdmin(`/admin/media/${mediaRouteKind(kind)}/${id}`);

  const productId = text(formData.get("productId"));
  const displayName = text(formData.get("displayName"));
  const alt = text(formData.get("alt"));
  const title = text(formData.get("title"));
  const caption = text(formData.get("caption"));
  const description = text(formData.get("description"));

  if (kind === "image") {
    const image = await prisma.productImage.findFirst({
      where: {
        id,
        productId
      },
      select: {
        metadata: true
      }
    });
    if (!image) {
      redirect("/admin/media?error=not_found");
    }
    const metadata = readMetadata(image?.metadata);
    await prisma.productImage.update({
      where: {
        id
      },
      data: {
        alt,
        metadata: {
          ...metadata,
          displayName,
          alt,
          title,
          caption,
          description
        } as Prisma.InputJsonValue
      }
    });
  } else {
    const product = await prisma.product.findUnique({
      where: {
        id: productId
      },
      select: {
        metadata: true
      }
    });
    if (!product) {
      redirect("/admin/media?error=not_found");
    }
    const metadata = readMetadata(product?.metadata);
    const media = Array.isArray(metadata.media) ? (metadata.media as Array<Record<string, unknown>>) : [];
    await prisma.product.update({
      where: {
        id: productId
      },
      data: {
        metadata: {
          ...metadata,
          media: media.map((item) =>
            item.id === id
              ? {
                  ...item,
                  displayName,
                  alt,
                  title,
                  caption,
                  description
                }
              : item
          )
        } as Prisma.InputJsonValue
      }
    });
  }

  revalidatePath("/admin/media");
  revalidatePath(`/admin/media/${mediaRouteKind(kind)}/${id}`);
  redirect(`/admin/media/${mediaRouteKind(kind)}/${id}`);
}

export async function deleteMedia(formData: FormData) {
  const kind = text(formData.get("kind"));
  const id = text(formData.get("id"));
  if (!isMediaKind(kind)) {
    redirect("/admin/media?error=not_found");
  }
  await requireSuperAdmin(`/admin/media/${mediaRouteKind(kind)}/${id}`);

  const productId = text(formData.get("productId"));

  if (kind === "image") {
    const image = await prisma.productImage.findFirst({
      where: {
        id,
        productId
      },
      select: {
        url: true
      }
    });
    if (image) {
      await prisma.productImage.delete({
        where: {
          id
        }
      });
      await deletePublicUpload(image.url);
    }
  } else {
    const product = await prisma.product.findUnique({
      where: {
        id: productId
      },
      select: {
        metadata: true
      }
    });
    if (!product) {
      redirect("/admin/media?error=not_found");
    }
    const metadata = readMetadata(product?.metadata);
    const media = Array.isArray(metadata.media) ? (metadata.media as Array<Record<string, unknown>>) : [];
    const mediaItem = media.find((item) => item.id === id);
    await prisma.product.update({
      where: {
        id: productId
      },
      data: {
        metadata: {
          ...metadata,
          media: media.filter((item) => item.id !== id)
        } as Prisma.InputJsonValue
      }
    });
    if (typeof mediaItem?.url === "string") {
      await deletePublicUpload(mediaItem.url);
    }
  }

  revalidatePath("/admin/media");
  redirect("/admin/media");
}

export async function regenerateMediaImageVariants(formData: FormData) {
  const id = text(formData.get("id"));
  const productId = text(formData.get("productId"));
  await requireSuperAdmin(`/admin/media/images/${id}`);
  const image = await prisma.productImage.findFirst({ where: { id, productId }, select: { id: true, url: true, metadata: true } });
  if (!image) return { ok: false, error: "not_found" } as const;

  try {
    const optimization = await generateImageVariants(image.url);
    if (!optimization) return { ok: false, error: "unsupported_format" } as const;
    const metadata = readMetadata(image.metadata);
    await prisma.productImage.update({
      where: { id },
      data: { metadata: { ...metadata, imageOptimization: optimization } as Prisma.InputJsonValue }
    });
    try {
      await saveMediaImageManifestEntry(image.url, optimization);
    } catch (error) {
      console.warn("Image variant manifest update failed", error);
    }
    await writeAuditLog({ action: "regenerate_media_image_variants", entityType: "product_image", entityId: id, after: { originalUrl: image.url, variants: Object.keys(optimization.variants) } });
    revalidatePath("/admin/media");
    revalidatePath(`/admin/media/images/${id}`);
    revalidatePath("/", "layout");
    return { ok: true } as const;
  } catch (error) {
    console.warn("Image variant regeneration failed", error);
    return { ok: false, error: "optimization_failed" } as const;
  }
}
