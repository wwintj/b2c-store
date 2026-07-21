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
import { removeMediaImageManifestEntry, saveMediaImageManifestEntry } from "@/lib/media-image-manifest";
import { getLibraryMediaAssets, removeLibraryMediaAsset, updateLibraryMediaAsset } from "@/lib/admin/media-assets";
import { getMediaLibrary } from "@/lib/admin/media-library";
import { withMediaLibraryFeedback } from "@/lib/admin/media-library-ui";
import {
  isMediaSeoLocale,
  mergeMediaLocalizedSeo,
  mergeMediaLocalizedSeoEntries,
  mediaSeoLocaleStatus,
  validateMediaSeoEntries,
  validateMediaSeoEntry
} from "@/lib/media-localized-seo";
import { getSiteLanguageSettings } from "@/lib/settings/site-language-settings";
import { updateProductMetadataMediaLocalizedSeo } from "@/lib/admin/product-metadata-media-seo";

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function getUploadBaseDir() {
  return process.env.UPLOAD_BASE_DIR || "/var/lib/b2c-store";
}

function getPublicUploadPath(url: string) {
  if (!url.startsWith("/uploads/products/") && !url.startsWith("/uploads/media/")) {
    return null;
  }

  const uploadBaseDir = path.resolve(getUploadBaseDir());
  const publicRoot = url.startsWith("/uploads/media/") ? "media" : "products";
  const rootDir = path.resolve(uploadBaseDir, "uploads", publicRoot);
  const targetPath = path.resolve(rootDir, url.replace(new RegExp(`^/uploads/${publicRoot}/`), ""));
  const relativePath = path.relative(rootDir, targetPath);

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

function revalidateLocalizedMediaSeoPaths({
  id,
  productId,
  product
}: {
  id: string;
  productId?: string;
  product?: { slug: string; translations: Array<{ locale: string; slug: string }> };
}) {
  revalidatePath("/admin/media");
  revalidatePath("/admin/media/seo-audit");
  revalidatePath(`/admin/media/images/${id}`);
  if (!productId || !product) return;
  revalidatePath(`/admin/products/${productId}/edit`);
  revalidatePath("/products");
  revalidatePath(`/products/${product.slug}`);
  for (const translation of product.translations) {
    revalidatePath(`/${translation.locale}/products`);
    revalidatePath(`/${translation.locale}/products/${translation.slug}`);
  }
}

export async function updateMedia(formData: FormData) {
  const kind = text(formData.get("kind"));
  const id = text(formData.get("id"));
  if (!isMediaKind(kind)) {
    redirect("/admin/media?error=not_found");
  }
  await requireSuperAdmin(`/admin/media/${mediaRouteKind(kind)}/${id}`);

  const productId = text(formData.get("productId"));
  const source = text(formData.get("source"));
  const displayName = text(formData.get("displayName"));
  const recommendedFileName = text(formData.get("recommendedFileName"));
  const alt = text(formData.get("alt"));
  const title = text(formData.get("title"));
  const caption = text(formData.get("caption"));
  const description = text(formData.get("description"));

  try {
    if (source === "library") {
      const updated = await updateLibraryMediaAsset(id, { displayName, recommendedFileName, alt, title, caption, description });
      if (!updated) redirect("/admin/media?error=not_found");
      await writeAuditLog({ action: "update_media_library_asset", entityType: "media", entityId: id, entityLabel: displayName, after: { displayName, recommendedFileName, alt, title, caption, description } });
    } else if (kind === "image") {
      const image = await prisma.productImage.findFirst({ where: { id, productId }, select: { metadata: true } });
      if (!image) redirect("/admin/media?error=not_found");
      const metadata = readMetadata(image.metadata);
      await prisma.productImage.update({
        where: { id },
        data: { alt, metadata: { ...metadata, displayName, recommendedFileName, alt, title, caption, description } as Prisma.InputJsonValue }
      });
    } else {
      const product = await prisma.product.findUnique({ where: { id: productId }, select: { metadata: true } });
      if (!product) redirect("/admin/media?error=not_found");
      const metadata = readMetadata(product.metadata);
      const media = Array.isArray(metadata.media) ? (metadata.media as Array<Record<string, unknown>>) : [];
      await prisma.product.update({
        where: { id: productId },
        data: {
          metadata: {
            ...metadata,
            media: media.map((item) => item.id === id ? { ...item, displayName, recommendedFileName, alt, title, caption, description } : item)
          } as Prisma.InputJsonValue
        }
      });
    }
  } catch (error) {
    console.warn("Media metadata update failed", error);
    redirect(`/admin/media/${mediaRouteKind(kind)}/${id}?saveError=1`);
  }

  revalidatePath("/admin/media");
  revalidatePath(`/admin/media/${mediaRouteKind(kind)}/${id}`);
  redirect(`/admin/media/${mediaRouteKind(kind)}/${id}?saved=1`);
}

export async function updateMediaFileInfo(formData: FormData) {
  const id = text(formData.get("id"));
  const productId = text(formData.get("productId"));
  const source = text(formData.get("source"));
  const displayName = text(formData.get("displayName"));
  const recommendedFileName = text(formData.get("recommendedFileName"));

  await requireSuperAdmin(`/admin/media/images/${id}`);
  if (!id || !["library", "productImage", "productMetadata"].includes(source)) {
    return { ok: false, error: "invalid_media" } as const;
  }
  const fieldErrors: Record<string, string> = {};
  if (displayName.length > 1000) fieldErrors.displayName = "Display Name 不能超过 1000 个字符。";
  if (recommendedFileName.length > 1000) fieldErrors.recommendedFileName = "Recommended File Name 不能超过 1000 个字符。";
  if (Object.keys(fieldErrors).length) return { ok: false, error: "validation_failed", fieldErrors } as const;

  try {
    if (source === "library") {
      const updated = await updateLibraryMediaAsset(id, { displayName, recommendedFileName });
      if (!updated) return { ok: false, error: "not_found" } as const;
    } else if (source === "productImage") {
      if (!productId) return { ok: false, error: "invalid_media" } as const;
      const image = await prisma.productImage.findFirst({ where: { id, productId }, select: { metadata: true } });
      if (!image) return { ok: false, error: "not_found" } as const;
      const metadata = readMetadata(image.metadata);
      await prisma.productImage.update({
        where: { id },
        data: { metadata: { ...metadata, displayName, recommendedFileName } as Prisma.InputJsonValue }
      });
    } else {
      if (!productId) return { ok: false, error: "invalid_media" } as const;
      const product = await prisma.product.findUnique({ where: { id: productId }, select: { metadata: true } });
      if (!product) return { ok: false, error: "not_found" } as const;
      const metadata = readMetadata(product.metadata);
      const media = Array.isArray(metadata.media) ? metadata.media as Array<Record<string, unknown>> : [];
      if (!media.some((item) => item.id === id)) return { ok: false, error: "not_found" } as const;
      await prisma.product.update({
        where: { id: productId },
        data: {
          metadata: {
            ...metadata,
            media: media.map((item) => item.id === id ? { ...item, displayName, recommendedFileName } : item)
          } as Prisma.InputJsonValue
        }
      });
    }
    await writeAuditLog({
      action: "update_media_file_info",
      entityType: source === "library" ? "media" : "product_media",
      entityId: id,
      after: { displayName, recommendedFileName }
    });
  } catch (error) {
    console.warn("Media file information update failed", { id, source, error: error instanceof Error ? error.message : "unknown" });
    return { ok: false, error: "update_failed" } as const;
  }

  revalidatePath("/admin/media");
  revalidatePath(`/admin/media/images/${id}`);
  return { ok: true, displayName, recommendedFileName } as const;
}

export async function updateMediaSeoMetadata(formData: FormData) {
  const id = text(formData.get("id"));
  const productId = text(formData.get("productId"));
  const source = text(formData.get("source"));
  const alt = text(formData.get("alt")).slice(0, 1000);
  const title = text(formData.get("title")).slice(0, 1000);
  const caption = text(formData.get("caption")).slice(0, 5000);
  const description = text(formData.get("description")).slice(0, 10000);

  await requireSuperAdmin("/admin/media/seo-audit");

  if (!id || !["library", "productImage", "productMetadata"].includes(source)) {
    return { ok: false, error: "invalid_media" } as const;
  }

  try {
    if (source === "library") {
      const updated = await updateLibraryMediaAsset(id, { alt, title, caption, description });
      if (!updated) return { ok: false, error: "not_found" } as const;
      await writeAuditLog({
        action: "update_media_seo_metadata",
        entityType: "media",
        entityId: id,
        entityLabel: updated.displayName,
        after: { alt, title, caption, description }
      });
    } else if (source === "productImage") {
      const image = await prisma.productImage.findFirst({ where: { id, productId }, select: { metadata: true, url: true } });
      if (!image) return { ok: false, error: "not_found" } as const;
      const metadata = readMetadata(image.metadata);
      await prisma.productImage.update({
        where: { id },
        data: { alt, metadata: { ...metadata, alt, title, caption, description } as Prisma.InputJsonValue }
      });
      await writeAuditLog({
        action: "update_media_seo_metadata",
        entityType: "product_image",
        entityId: id,
        entityLabel: image.url,
        after: { alt, title, caption, description }
      });
    } else {
      const product = await prisma.product.findUnique({ where: { id: productId }, select: { metadata: true } });
      if (!product) return { ok: false, error: "not_found" } as const;
      const metadata = readMetadata(product.metadata);
      const media = Array.isArray(metadata.media) ? (metadata.media as Array<Record<string, unknown>>) : [];
      if (!media.some((item) => item.id === id)) return { ok: false, error: "not_found" } as const;
      await prisma.product.update({
        where: { id: productId },
        data: {
          metadata: {
            ...metadata,
            media: media.map((item) => item.id === id ? { ...item, alt, title, caption, description } : item)
          } as Prisma.InputJsonValue
        }
      });
      await writeAuditLog({
        action: "update_media_seo_metadata",
        entityType: "product_media",
        entityId: id,
        after: { alt, title, caption, description }
      });
    }
  } catch (error) {
    console.warn("Media SEO metadata update failed", error);
    return { ok: false, error: "update_failed" } as const;
  }

  revalidatePath("/admin/media");
  revalidatePath("/admin/media/seo-audit");
  revalidatePath(`/admin/media/images/${id}`);
  return { ok: true } as const;
}

export async function updateLocalizedMediaSeoMetadata(formData: FormData) {
  await requireSuperAdmin("/admin/media/seo-audit");

  const id = text(formData.get("id"));
  const productId = text(formData.get("productId"));
  const source = text(formData.get("source"));
  const localeValue = text(formData.get("locale"));
  const hasRecommendedFileName = formData.has("recommendedFileName");
  const recommendedFileName = text(formData.get("recommendedFileName"));
  if (!id || !isMediaSeoLocale(localeValue) || !["library", "productImage", "productMetadata"].includes(source)) {
    return { ok: false, error: "invalid_media" } as const;
  }
  if (recommendedFileName.length > 1000) {
    return { ok: false, error: "validation_failed", fieldErrors: { recommendedFileName: "Recommended File Name 不能超过 1000 个字符。" } } as const;
  }

  const validation = validateMediaSeoEntry({
    alt: text(formData.get("alt")),
    title: text(formData.get("title")),
    caption: text(formData.get("caption")),
    description: text(formData.get("description"))
  });
  if (!validation.valid) {
    return { ok: false, error: "validation_failed", fieldErrors: validation.errors } as const;
  }

  try {
    if (source === "library") {
      const assets = await getLibraryMediaAssets();
      const current = assets.find((asset) => asset.id === id && asset.kind === "image");
      if (!current) return { ok: false, error: "not_found" } as const;
      const localizedSeo = mergeMediaLocalizedSeo(current.localizedSeo, localeValue, validation.entry);
      const updated = await updateLibraryMediaAsset(id, { localizedSeo, ...(hasRecommendedFileName ? { recommendedFileName } : {}) });
      if (!updated) return { ok: false, error: "not_found" } as const;
      await writeAuditLog({
        action: "update_localized_media_seo",
        entityType: "media",
        entityId: id,
        entityLabel: updated.displayName,
        after: {
          locale: localeValue,
          status: mediaSeoLocaleStatus(localizedSeo, localeValue),
          hasAlt: Boolean(validation.entry.alt),
          hasTitle: Boolean(validation.entry.title),
          hasCaption: Boolean(validation.entry.caption),
          hasDescription: Boolean(validation.entry.description)
        }
      });
    } else if (source === "productImage") {
      if (!productId) return { ok: false, error: "invalid_media" } as const;
      const image = await prisma.productImage.findFirst({
        where: { id, productId },
        select: {
          metadata: true,
          url: true,
          product: {
            select: {
              slug: true,
              translations: { select: { locale: true, slug: true } }
            }
          }
        }
      });
      if (!image) return { ok: false, error: "not_found" } as const;
      const metadata = readMetadata(image.metadata);
      const localizedSeo = mergeMediaLocalizedSeo(metadata.localizedSeo, localeValue, validation.entry);
      const languageSettings = await getSiteLanguageSettings();
      await prisma.productImage.update({
        where: { id },
        data: {
          alt: localeValue === languageSettings.defaultLocale ? validation.entry.alt : undefined,
          metadata: {
            ...metadata,
            ...(hasRecommendedFileName ? { recommendedFileName } : {}),
            localizedSeo
          } as Prisma.InputJsonValue
        }
      });
      await writeAuditLog({
        action: "update_localized_media_seo",
        entityType: "product_image",
        entityId: id,
        entityLabel: image.url,
        after: {
          productId,
          locale: localeValue,
          status: mediaSeoLocaleStatus(localizedSeo, localeValue),
          hasAlt: Boolean(validation.entry.alt),
          hasTitle: Boolean(validation.entry.title),
          hasCaption: Boolean(validation.entry.caption),
          hasDescription: Boolean(validation.entry.description)
        }
      });
      revalidateLocalizedMediaSeoPaths({ id, productId, product: image.product });
    } else {
      if (!productId) return { ok: false, error: "invalid_media" } as const;
      const product = await prisma.product.findUnique({
        where: { id: productId },
        select: { metadata: true, slug: true, translations: { select: { locale: true, slug: true } } }
      });
      if (!product) return { ok: false, error: "not_found" } as const;
      const mutation = updateProductMetadataMediaLocalizedSeo({
        metadata: product.metadata,
        mediaId: id,
        locale: localeValue,
        entry: validation.entry,
        ...(hasRecommendedFileName ? { recommendedFileName } : {})
      });
      if (!mutation) return { ok: false, error: "not_found" } as const;
      await prisma.product.update({
        where: { id: productId },
        data: { metadata: mutation.metadata as Prisma.InputJsonValue }
      });
      await writeAuditLog({
        action: "update_localized_media_seo",
        entityType: "product_media",
        entityId: id,
        after: {
          productId,
          locale: localeValue,
          status: mediaSeoLocaleStatus(mutation.localizedSeo, localeValue),
          hasAlt: Boolean(validation.entry.alt),
          hasTitle: Boolean(validation.entry.title),
          hasCaption: Boolean(validation.entry.caption),
          hasDescription: Boolean(validation.entry.description),
          usedAiTranslation: false
        }
      });
      revalidateLocalizedMediaSeoPaths({ id, productId, product });
    }
  } catch (error) {
    console.warn("Localized media SEO update failed", {
      id,
      productId: productId || undefined,
      source,
      locale: localeValue,
      error: error instanceof Error ? error.message : "unknown"
    });
    return { ok: false, error: "update_failed" } as const;
  }

  revalidatePath("/admin/media");
  revalidatePath("/admin/media/seo-audit");
  revalidatePath(`/admin/media/images/${id}`);
  return { ok: true, locale: localeValue, entry: validation.entry } as const;
}

export async function updateAllLocalizedMediaSeoMetadata(formData: FormData) {
  await requireSuperAdmin("/admin/media/seo-audit");

  const id = text(formData.get("id"));
  const productId = text(formData.get("productId"));
  const source = text(formData.get("source"));
  const entriesJson = text(formData.get("entries"));
  const hasRecommendedFileName = formData.has("recommendedFileName");
  const recommendedFileName = text(formData.get("recommendedFileName"));
  const usedAiTranslation = text(formData.get("usedAiTranslation")) === "true";
  if (!id || !["library", "productImage", "productMetadata"].includes(source) || !entriesJson || entriesJson.length > 120_000) {
    return { ok: false, error: "invalid_media" } as const;
  }
  if (recommendedFileName.length > 1000) {
    return { ok: false, error: "validation_failed", localeErrors: {}, fieldErrors: { recommendedFileName: "Recommended File Name 不能超过 1000 个字符。" } } as const;
  }

  let parsedEntries: unknown;
  try {
    parsedEntries = JSON.parse(entriesJson);
  } catch {
    return { ok: false, error: "validation_failed", localeErrors: {} } as const;
  }
  const validation = validateMediaSeoEntries(parsedEntries);
  if (!validation.valid) {
    return {
      ok: false,
      error: "validation_failed",
      localeErrors: validation.localeErrors,
      invalidLocales: validation.invalidLocales
    } as const;
  }

  const locales = Object.keys(validation.entries).filter(isMediaSeoLocale);
  const changedFields = Array.from(new Set(locales.flatMap((locale) =>
    Object.entries(validation.entries[locale] ?? {}).filter(([, value]) => Boolean(value)).map(([field]) => field)
  )));

  try {
    if (source === "library") {
      const assets = await getLibraryMediaAssets();
      const current = assets.find((asset) => asset.id === id && asset.kind === "image");
      if (!current) return { ok: false, error: "not_found" } as const;
      const localizedSeo = mergeMediaLocalizedSeoEntries(current.localizedSeo, validation.entries);
      const updated = await updateLibraryMediaAsset(id, { localizedSeo, ...(hasRecommendedFileName ? { recommendedFileName } : {}) });
      if (!updated) return { ok: false, error: "not_found" } as const;
      await writeAuditLog({
        action: "update_all_localized_media_seo",
        entityType: "media",
        entityId: id,
        entityLabel: updated.displayName,
        after: {
          locales,
          changedFields,
          statuses: Object.fromEntries(locales.map((locale) => [locale, mediaSeoLocaleStatus(localizedSeo, locale)])),
          usedAiTranslation
        }
      });
      revalidateLocalizedMediaSeoPaths({ id });
      return { ok: true, entries: validation.entries, localizedSeo, locales } as const;
    }

    if (!productId) return { ok: false, error: "invalid_media" } as const;
    if (source === "productMetadata") {
      const product = await prisma.product.findUnique({
        where: { id: productId },
        select: { metadata: true, slug: true, translations: { select: { locale: true, slug: true } } }
      });
      if (!product) return { ok: false, error: "not_found" } as const;
      const mutation = updateProductMetadataMediaLocalizedSeo({
        metadata: product.metadata,
        mediaId: id,
        entries: validation.entries,
        ...(hasRecommendedFileName ? { recommendedFileName } : {})
      });
      if (!mutation) return { ok: false, error: "not_found" } as const;
      await prisma.product.update({
        where: { id: productId },
        data: { metadata: mutation.metadata as Prisma.InputJsonValue }
      });
      await writeAuditLog({
        action: "update_localized_media_seo",
        entityType: "product_media",
        entityId: id,
        after: {
          productId,
          locales,
          statuses: Object.fromEntries(locales.map((locale) => [locale, mediaSeoLocaleStatus(mutation.localizedSeo, locale)])),
          hasAlt: locales.some((locale) => Boolean(validation.entries[locale]?.alt)),
          hasTitle: locales.some((locale) => Boolean(validation.entries[locale]?.title)),
          hasCaption: locales.some((locale) => Boolean(validation.entries[locale]?.caption)),
          hasDescription: locales.some((locale) => Boolean(validation.entries[locale]?.description)),
          usedAiTranslation
        }
      });
      revalidateLocalizedMediaSeoPaths({ id, productId, product });
      return { ok: true, entries: validation.entries, localizedSeo: mutation.localizedSeo, locales } as const;
    }
    const image = await prisma.productImage.findFirst({
      where: { id, productId },
      select: {
        alt: true,
        metadata: true,
        url: true,
        product: { select: { slug: true, translations: { select: { locale: true, slug: true } } } }
      }
    });
    if (!image) return { ok: false, error: "not_found" } as const;
    const metadata = readMetadata(image.metadata);
    const localizedSeo = mergeMediaLocalizedSeoEntries(metadata.localizedSeo, validation.entries);
    const languageSettings = await getSiteLanguageSettings();
    const defaultEntry = validation.entries[languageSettings.defaultLocale];
    await prisma.productImage.update({
      where: { id },
      data: {
        alt: defaultEntry ? defaultEntry.alt : image.alt,
        metadata: { ...metadata, ...(hasRecommendedFileName ? { recommendedFileName } : {}), localizedSeo } as Prisma.InputJsonValue
      }
    });
    await writeAuditLog({
      action: "update_all_localized_media_seo",
      entityType: "product_image",
      entityId: id,
      entityLabel: image.url,
      after: {
        productId,
        locales,
        changedFields,
        statuses: Object.fromEntries(locales.map((locale) => [locale, mediaSeoLocaleStatus(localizedSeo, locale)])),
        usedAiTranslation
      }
    });
    revalidateLocalizedMediaSeoPaths({ id, productId, product: image.product });
    return { ok: true, entries: validation.entries, localizedSeo, locales } as const;
  } catch (error) {
    console.warn("Localized media SEO batch update failed", {
      id,
      productId: productId || undefined,
      source,
      locales,
      error: error instanceof Error ? error.message : "unknown"
    });
    return { ok: false, error: "update_failed" } as const;
  }
}

export async function deleteMedia(formData: FormData) {
  const kind = text(formData.get("kind"));
  const id = text(formData.get("id"));
  const returnTo = text(formData.get("returnTo"));
  if (!isMediaKind(kind)) {
    redirect(withMediaLibraryFeedback(returnTo, "error", "not_found"));
  }
  await requireSuperAdmin(`/admin/media/${mediaRouteKind(kind)}/${id}`);

  const productId = text(formData.get("productId"));
  const source = text(formData.get("source"));

  if (source === "library") {
    const asset = await removeLibraryMediaAsset(id);
    if (!asset) redirect(withMediaLibraryFeedback(returnTo, "error", "not_found"));
    await deletePublicUpload(asset.url);
    await Promise.all(Object.values(asset.imageOptimization?.variants ?? {}).map((variant) => variant ? deletePublicUpload(variant.url) : Promise.resolve()));
    try {
      await removeMediaImageManifestEntry(asset.url);
    } catch (error) {
      console.warn("Media image manifest cleanup failed", error);
    }
    await writeAuditLog({ action: "delete_media_library_asset", entityType: "media", entityId: id, entityLabel: asset.displayName, before: { kind: asset.kind, url: asset.url } });
  } else if (kind === "image") {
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
      redirect(withMediaLibraryFeedback(returnTo, "error", "not_found"));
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
  redirect(withMediaLibraryFeedback(returnTo, "deleted", "1"));
}

export async function regenerateMediaImageVariants(formData: FormData) {
  const id = text(formData.get("id"));
  const productId = text(formData.get("productId"));
  const source = text(formData.get("source"));
  await requireSuperAdmin(`/admin/media/images/${id}`);
  if (source === "library") {
    const assets = await getLibraryMediaAssets();
    const asset = assets.find((item) => item.id === id && item.kind === "image");
    if (!asset) return { ok: false, error: "not_found" } as const;
    try {
      const optimization = await generateImageVariants(asset.url);
      if (!optimization) return { ok: false, error: "unsupported_format" } as const;
      await updateLibraryMediaAsset(id, { imageOptimization: optimization });
      await saveMediaImageManifestEntry(asset.url, optimization);
      await writeAuditLog({ action: "regenerate_media_image_variants", entityType: "media", entityId: id, after: { originalUrl: asset.url, variants: Object.keys(optimization.variants) } });
      revalidatePath("/admin/media");
      revalidatePath(`/admin/media/images/${id}`);
      return { ok: true } as const;
    } catch (error) {
      console.warn("Media library image variant regeneration failed", error);
      return { ok: false, error: "optimization_failed" } as const;
    }
  }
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

export async function searchProductMedia(kindInput: string, queryInput = "") {
  await requireSuperAdmin("/admin/products");
  const kind = isMediaKind(kindInput) ? kindInput : "image";
  const items = await getMediaLibrary({ kind, query: queryInput.trim().slice(0, 100), sort: "latest" });
  return items.slice(0, 60).map((item) => ({
    id: item.id,
    kind: item.kind,
    url: item.publicUrl,
    fileName: item.fileName,
    displayName: item.displayName,
    alt: item.alt,
    title: item.title,
    caption: item.caption,
    description: item.description,
    contentType: item.contentType,
    size: item.size
  }));
}
