"use server";

import { randomUUID } from "crypto";
import { unlink } from "fs/promises";
import path from "path";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { sanitizeHtml } from "@/lib/html-sanitize";
import {
  captureAuditRequestContext,
  writeAuditLog,
  type AuditRequestContext
} from "@/lib/admin/audit-log";
import { routing, type Locale } from "@/i18n/routing";
import { localePathFor } from "@/i18n/locale-detection";
import { mergeCategorySeoMetadata, readCategorySeoInput } from "@/lib/category-seo";
import {
  categoryLocalizedPath,
  categoryLocalizedSlugError
} from "@/lib/category-localized-slug";
import { prisma } from "@/lib/prisma";
import { defaultProductDetailSections, type ProductDetailSections } from "@/lib/product-detail-sections";
import { saveUploadedFile } from "@/lib/uploads/file-storage";
import { getMediaItem } from "@/lib/admin/media-library";
import { buildProductReadiness } from "@/lib/admin/product-readiness";
import { isCurrencyCode, minorToMajor, parseMoneyToMinor, readPriceOverrides, supportedCurrencyCodes, type CurrencyCode } from "@/lib/currency";
import { getCartSettings } from "@/lib/settings/cart-settings";
import { getContactSettings } from "@/lib/settings/contact-settings";
import { getCurrencySettings } from "@/lib/settings/currency-settings";
import { getSiteLanguageSettings } from "@/lib/settings/site-language-settings";
import {
  productSaveErrorMessage,
  productSaveIntent,
  productSaveSuccessMessage,
  productStatusIntent,
  nextProductStatus,
  statusForProductSaveIntent,
  validateProductSaveForm,
  type ProductStatus,
  type ProductStatusActionResult,
  type ProductSaveState
} from "@/lib/admin/product-save-validation";
import {
  createProductSaveTrace,
  normalizeProductActionRequestId,
  ProductSaveTimeoutError,
  withProductSaveTimeout
} from "@/lib/admin/product-save-runtime";
import {
  normalizeProductLocalizedSlug,
  parseProductSeoTags,
  productLocalizedSlugError
} from "@/lib/product-localized-seo";
import {
  prismaUniqueTarget,
  productLegacySlug,
  productSlugConflictFeedback,
  productSlugRedirectPlan,
  type ProductSlugConflict
} from "@/lib/admin/product-slug-save";
import {
  categoryLegacySlug,
  categorySlugConflictCode,
  categorySlugRedirectPlan,
  type CategorySlugConflict
} from "@/lib/admin/category-slug-save";
import {
  resolveAdminLocalizedTitle,
  safeAdminProductsReturnTo,
  withAdminProductsFeedback
} from "@/lib/admin/admin-product-list";
import {
  safeDeletedProductsReturnTo,
  withDeletedProductsFeedback
} from "@/lib/admin/deleted-product-ui";
import {
  getPermanentProductDeleteContext,
  PermanentProductDeleteError,
  refreshDeletableProductFiles
} from "@/lib/admin/deleted-product-service";
import {
  deleteSafeProductFiles,
  type ProductFileCleanupResult
} from "@/lib/admin/product-file-cleanup";
import { removeMediaImageManifestEntry } from "@/lib/media-image-manifest";
import {
  getCategoryMovePlan,
  safeAdminCategoriesReturnTo,
  withAdminCategoriesFeedback
} from "@/lib/admin/admin-category-list";

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function parseSortOrder(value: FormDataEntryValue | null) {
  const parsed = Number(text(value));
  return Number.isFinite(parsed) ? parsed : 0;
}

function parseNonNegativeInt(value: FormDataEntryValue | null, fallback = 0) {
  const parsed = Number(text(value));
  return Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : fallback;
}

type ProductMetadata = {
  [key: string]: unknown;
  sortOrder?: number;
  priceOverridesMinor?: Partial<Record<CurrencyCode, string>>;
  seo?: {
    title?: string;
    description?: string;
    focusKeyword?: string;
    tags?: string[];
  };
  media?: Array<{
    id: string;
    kind: "video" | "attachment";
    fileName: string;
    originalFileName?: string;
    storedFileName?: string;
    mimeType?: string;
    url: string;
    contentType: string;
    size: number;
    source?: "mediaLibrary";
    libraryMediaId?: string;
  }>;
  detailSections?: ProductDetailSections;
};

const allowedCurrencies = new Set([
  "USD",
  "CNY",
  "EUR",
  "GBP",
  "JPY",
  "KRW",
  "RUB",
  "SAR",
  "SGD",
  "HKD",
  "AUD",
  "CAD"
]);

function parseMetadata(value: unknown): ProductMetadata {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  const metadata = value as ProductMetadata;
  return {
    ...metadata,
    sortOrder: metadata.sortOrder,
    seo: metadata.seo,
    media: Array.isArray(metadata.media) ? metadata.media : []
  };
}

function checkbox(formData: FormData, key: string) {
  return text(formData.get(key)) === "on";
}

function parseProductDetailSections(formData: FormData): ProductDetailSections {
  const highlights = Array.from({ length: 8 }, (_, index) => ({
    text: text(formData.get(`highlight_${index}_text`)),
    enabled: checkbox(formData, `highlight_${index}_enabled`)
  })).filter((item) => item.text);
  const specifications = Array.from({ length: 20 }, (_, index) => ({
    name: text(formData.get(`specification_${index}_name`)),
    value: text(formData.get(`specification_${index}_value`)),
    enabled: checkbox(formData, `specification_${index}_enabled`)
  })).filter((item) => item.name && item.value);
  const applications = Array.from({ length: 8 }, (_, index) => ({
    text: text(formData.get(`application_${index}_text`)),
    enabled: checkbox(formData, `application_${index}_enabled`)
  })).filter((item) => item.text);
  const faqs = Array.from({ length: 10 }, (_, index) => ({
    question: text(formData.get(`faq_${index}_question`)),
    answer: text(formData.get(`faq_${index}_answer`)),
    enabled: checkbox(formData, `faq_${index}_enabled`)
  })).filter((item) => item.question && item.answer);
  const buttonLink = text(formData.get("inquiryButtonLink")) || defaultProductDetailSections.inquiry.buttonLink;

  return {
    highlights,
    specifications,
    applications,
    faqs,
    inquiry: {
      enabled: checkbox(formData, "inquiryEnabled"),
      title: text(formData.get("inquiryTitle")) || defaultProductDetailSections.inquiry.title,
      description: text(formData.get("inquiryDescription")) || defaultProductDetailSections.inquiry.description,
      buttonText: text(formData.get("inquiryButtonText")) || defaultProductDetailSections.inquiry.buttonText,
      buttonLink: buttonLink.startsWith("/") || buttonLink.startsWith("http://") || buttonLink.startsWith("https://")
        ? buttonLink
        : defaultProductDetailSections.inquiry.buttonLink,
      showWhatsAppButton: checkbox(formData, "inquiryShowWhatsAppButton"),
      showContactButton: checkbox(formData, "inquiryShowContactButton")
    }
  };
}

async function nextFirstPinnedSort(client: Prisma.TransactionClient | typeof prisma = prisma) {
  const minPinnedSort = (await client.product.aggregate({
    _min: { pinnedSort: true },
    where: { isPinned: true, deletedAt: null }
  }))._min.pinnedSort;

  return minPinnedSort == null ? 0 : minPinnedSort - 1;
}

function readLocalizedProductInput(formData: FormData, locale: Locale) {
  const prefix = `translation_${locale}_`;
  const name = locale === "en" ? text(formData.get("title")) : text(formData.get(`${prefix}name`));
  return {
    locale,
    name,
    slug: normalizeProductLocalizedSlug(text(formData.get(`${prefix}slug`))),
    shortDescription: sanitizeHtml(text(formData.get(locale === "en" ? "shortDescription" : `${prefix}shortDescription`))),
    description: sanitizeHtml(text(formData.get(locale === "en" ? "description" : `${prefix}description`))),
    seoTitle: text(formData.get(`${prefix}seoTitle`)),
    metaDescription: text(formData.get(`${prefix}metaDescription`)),
    focusKeyword: text(formData.get(`${prefix}focusKeyword`)),
    seoTags: parseProductSeoTags(formData.get(`${prefix}seoTags`))
  };
}

type LocalizedSlugCandidate = { locale: Locale; slug: string };

async function findProductSlugConflicts({
  productId,
  legacySlug,
  localizedSlugs
}: {
  productId?: string;
  legacySlug: string;
  localizedSlugs: LocalizedSlugCandidate[];
}): Promise<ProductSlugConflict[]> {
  const [legacyConflict, translationConflicts, redirectConflicts] = await Promise.all([
    prisma.product.findFirst({
      where: { slug: legacySlug, ...(productId ? { id: { not: productId } } : {}) },
      select: { id: true }
    }),
    prisma.productTranslation.findMany({
      where: {
        OR: localizedSlugs.map((item) => ({ locale: item.locale, slug: item.slug })),
        ...(productId ? { productId: { not: productId } } : {})
      },
      select: { locale: true }
    }),
    prisma.productSlugRedirect.findMany({
      where: {
        OR: localizedSlugs.map((item) => ({ locale: item.locale, oldSlug: item.slug })),
        ...(productId ? { productId: { not: productId } } : {})
      },
      select: { locale: true }
    })
  ]);

  return [
    ...(legacyConflict ? [{ category: "legacy_current", locale: "en", source: "products" } as const] : []),
    ...translationConflicts.map((conflict) => ({
      category: "translation_current" as const,
      locale: conflict.locale as Locale,
      source: "product_translations" as const
    })),
    ...redirectConflicts.map((conflict) => ({
      category: "redirect_history" as const,
      locale: conflict.locale as Locale,
      source: "product_slug_redirects" as const
    }))
  ];
}

function logProductSlugConflicts(
  trace: ReturnType<typeof createProductSaveTrace>,
  stage: string,
  conflicts: ProductSlugConflict[]
) {
  for (const conflict of conflicts) {
    trace.event(stage, {
      conflictCategory: conflict.category,
      locale: conflict.locale,
      conflictSource: conflict.source
    });
  }
}

function readLocalizedCategoryInput(formData: FormData, locale: Locale) {
  const prefix = `translation_${locale}_`;
  return {
    locale,
    name: text(formData.get(locale === "en" ? "name" : `${prefix}name`)),
    slug: text(formData.get(`${prefix}slug`)),
    description: text(formData.get(locale === "en" ? "description" : `${prefix}description`))
  };
}

type CategoryLocalizedSlugCandidate = { locale: Locale; slug: string };

async function findCategorySlugConflicts({
  categoryId,
  legacySlug,
  localizedSlugs
}: {
  categoryId?: string;
  legacySlug: string;
  localizedSlugs: CategoryLocalizedSlugCandidate[];
}): Promise<CategorySlugConflict[]> {
  const [legacyConflict, translationConflicts, redirectConflicts] = await Promise.all([
    prisma.category.findFirst({
      where: { slug: legacySlug, ...(categoryId ? { id: { not: categoryId } } : {}) },
      select: { id: true }
    }),
    prisma.categoryTranslation.findMany({
      where: {
        OR: localizedSlugs.map((item) => ({ locale: item.locale, slug: item.slug })),
        ...(categoryId ? { categoryId: { not: categoryId } } : {})
      },
      select: { locale: true }
    }),
    prisma.categorySlugRedirect.findMany({
      where: {
        OR: localizedSlugs.map((item) => ({ locale: item.locale, oldSlug: item.slug })),
        ...(categoryId ? { categoryId: { not: categoryId } } : {})
      },
      select: { locale: true }
    })
  ]);

  return [
    ...(legacyConflict ? [{ category: "legacy_current", locale: "en", source: "categories" } as const] : []),
    ...translationConflicts.map((item) => ({
      category: "translation_current" as const,
      locale: item.locale as Locale,
      source: "category_translations" as const
    })),
    ...redirectConflicts.map((item) => ({
      category: "redirect_history" as const,
      locale: item.locale as Locale,
      source: "category_slug_redirects" as const
    }))
  ];
}

function getUploadBaseDir() {
  return process.env.UPLOAD_BASE_DIR || "/var/lib/b2c-store";
}

function getPublicUploadPath(url: string) {
  if (!url.startsWith("/uploads/products/")) {
    return null;
  }

  const uploadBaseDir = path.resolve(getUploadBaseDir());
  const relativePath = url.replace(/^\/uploads\/products\//, "");
  const productsDir = path.resolve(uploadBaseDir, "uploads", "products");
  const targetPath = path.resolve(productsDir, relativePath);
  const resolvedRelativePath = path.relative(productsDir, targetPath);

  if (!resolvedRelativePath || resolvedRelativePath.startsWith("..") || path.isAbsolute(resolvedRelativePath)) {
    return null;
  }

  return targetPath;
}

async function deletePublicUpload(url: string) {
  const targetPath = getPublicUploadPath(url);
  if (!targetPath) {
    return;
  }

  try {
    await unlink(targetPath);
  } catch {
    // Missing files should not block database cleanup.
  }
}

async function saveUpload(file: File, kind: "images" | "videos" | "attachments") {
  const relativeDir = path.join("uploads", "products", kind);
  const uploadKind = kind === "images"
    ? "productImage"
    : kind === "videos"
      ? "productVideo"
      : "productAttachment";
  const metadata = await saveUploadedFile(file, uploadKind, relativeDir);

  return {
    id: randomUUID(),
    fileName: metadata.originalFileName,
    originalFileName: metadata.originalFileName,
    storedFileName: metadata.storedFileName,
    url: metadata.url,
    contentType: metadata.mimeType,
    mimeType: metadata.mimeType,
    size: metadata.size
  };
}

async function maybeSaveUpload(formData: FormData, key: string, kind: "images" | "videos" | "attachments") {
  const file = formData.get(key);
  if (!(file instanceof File) || !file.name || file.size === 0) {
    return null;
  }

  return saveUpload(file, kind);
}

function categoryEditorFeedbackPath(
  categoryId: string | null,
  returnTo: string,
  key: "error" | "saved",
  value: string
) {
  const path = categoryId
    ? `/admin/categories/${encodeURIComponent(categoryId)}/edit`
    : "/admin/categories/new";
  const params = new URLSearchParams({ returnTo: safeAdminCategoriesReturnTo(returnTo), [key]: value });
  return `${path}?${params.toString()}`;
}

export async function saveCategory(formData: FormData) {
  const returnTo = safeAdminCategoriesReturnTo(formData.get("returnTo"));
  await requireSuperAdmin(returnTo);

  const id = text(formData.get("id"));
  const sortOrder = parseSortOrder(formData.get("sortOrder"));
  const isActive = text(formData.get("status")) === "active";
  const localizedCategories = routing.locales.map((locale) => readLocalizedCategoryInput(formData, locale));
  const englishCategory = localizedCategories.find((translation) => translation.locale === "en")!;
  const slug = categoryLegacySlug(localizedCategories);
  const categorySeo = readCategorySeoInput(formData);

  if (!englishCategory.name || !slug) {
    redirect(categoryEditorFeedbackPath(id || null, returnTo, "error", "missing_required_fields"));
  }

  for (const translation of localizedCategories) {
    const hasName = Boolean(translation.name);
    const hasSlug = Boolean(translation.slug);
    if (translation.locale !== "en" && hasName !== hasSlug) {
      redirect(categoryEditorFeedbackPath(id || null, returnTo, "error", `category_slug_${translation.locale}_pair`));
    }
    if (hasName || hasSlug) {
      const slugError = categoryLocalizedSlugError(translation.slug);
      if (slugError) {
        redirect(categoryEditorFeedbackPath(id || null, returnTo, "error", `category_slug_${translation.locale}_invalid`));
      }
    }
  }

  const activeLocalizedSlugs = localizedCategories
    .filter((translation) => translation.name && translation.slug)
    .map(({ locale, slug: localizedSlug }) => ({ locale, slug: localizedSlug }));
  const conflicts = await findCategorySlugConflicts({
    categoryId: id || undefined,
    legacySlug: slug,
    localizedSlugs: activeLocalizedSlugs
  });
  if (conflicts.length) {
    redirect(categoryEditorFeedbackPath(id || null, returnTo, "error", categorySlugConflictCode(conflicts)));
  }

  let savedCategoryId = id;
  let oldLocalizedSlugs: CategoryLocalizedSlugCandidate[] = [];
  try {
    const beforeCategory = id
      ? await prisma.category.findUnique({
          where: { id },
          select: {
            id: true,
            slug: true,
            sortOrder: true,
            isActive: true,
            metadata: true,
            translations: { select: { locale: true, slug: true } }
          }
        })
      : null;
    oldLocalizedSlugs = (beforeCategory?.translations ?? []).map((translation) => ({
      locale: translation.locale as Locale,
      slug: translation.slug
    }));

    savedCategoryId = await prisma.$transaction(async (tx) => {
      const existing = id
        ? await tx.category.findUnique({
            where: { id },
            select: { metadata: true }
          })
        : null;
      const metadata = mergeCategorySeoMetadata(existing?.metadata, categorySeo);
      const category = id
        ? await tx.category.update({
            where: { id },
            data: {
              slug,
              sortOrder,
              isActive,
              metadata: metadata as Prisma.InputJsonValue
            }
          })
        : await tx.category.create({
            data: {
              slug,
              sortOrder,
              isActive,
              metadata: metadata as Prisma.InputJsonValue
            }
          });

      for (const translation of localizedCategories) {
        const oldSlug = oldLocalizedSlugs.find((item) => item.locale === translation.locale)?.slug;
        if (translation.name && translation.slug) {
          const redirectPlan = categorySlugRedirectPlan(oldSlug, translation.slug);
          await tx.categorySlugRedirect.deleteMany({
            where: {
              categoryId: category.id,
              locale: translation.locale,
              oldSlug: redirectPlan.reusedSlugToDelete
            }
          });
          await tx.categoryTranslation.upsert({
            where: {
              categoryId_locale: {
                categoryId: category.id,
                locale: translation.locale
              }
            },
            update: {
              name: translation.name,
              slug: translation.slug,
              description: translation.description || null
            },
            create: {
              categoryId: category.id,
              locale: translation.locale,
              name: translation.name,
              slug: translation.slug,
              description: translation.description || null
            }
          });
          if (redirectPlan.oldSlugToCreate) {
            await tx.categorySlugRedirect.create({
              data: {
                categoryId: category.id,
                locale: translation.locale,
                oldSlug: redirectPlan.oldSlugToCreate
              }
            });
          }
        } else if (id && translation.locale !== "en") {
          await tx.categoryTranslation.deleteMany({
            where: {
              categoryId: category.id,
              locale: translation.locale
            }
          });
          if (oldSlug) {
            await tx.categorySlugRedirect.create({
              data: { categoryId: category.id, locale: translation.locale, oldSlug }
            });
          }
        }
      }
      return category.id;
    });

    await writeAuditLog({
      action: id ? "update_category" : "create_category",
      entityType: "category",
      entityId: savedCategoryId,
      entityLabel: englishCategory.name,
      before: beforeCategory,
      after: {
        name: englishCategory.name,
        slug,
        localizedSlugs: Object.fromEntries(activeLocalizedSlugs.map((item) => [item.locale, item.slug])),
        sortOrder,
        isActive,
        seoLocales: Object.keys(categorySeo)
      }
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      redirect(categoryEditorFeedbackPath(id || null, returnTo, "error", "category_slug_conflict"));
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      redirect(withAdminCategoriesFeedback(returnTo, "error", "category_not_found"));
    }

    throw error;
  }

  revalidatePath("/admin/categories");
  revalidatePath(`/admin/categories/${savedCategoryId}/edit`);
  revalidatePath("/products");
  const pathsToRevalidate = new Set([
    ...oldLocalizedSlugs.map((item) => `${item.locale}:${item.slug}`),
    ...activeLocalizedSlugs.map((item) => `${item.locale}:${item.slug}`)
  ]);
  for (const value of pathsToRevalidate) {
    const [locale, localizedSlug] = value.split(":") as [Locale, string];
    revalidatePath(localePathFor(categoryLocalizedPath(localizedSlug), locale));
  }
  redirect(categoryEditorFeedbackPath(savedCategoryId, returnTo, "saved", id ? "category_saved" : "category_created"));
}

export async function deleteCategory(formData: FormData) {
  const returnTo = safeAdminCategoriesReturnTo(formData.get("returnTo"));
  await requireSuperAdmin(returnTo);

  const id = text(formData.get("id"));
  if (!id) {
    redirect(withAdminCategoriesFeedback(returnTo, "error", "missing_required_fields"));
  }

  const category = await prisma.category.findUnique({
    where: { id },
    include: {
      translations: true,
      _count: {
        select: {
          products: true
        }
      }
    }
  });

  if (!category) {
    redirect(withAdminCategoriesFeedback(returnTo, "error", "category_not_found"));
  }

  const productCount = category._count.products;

  try {
    await prisma.$transaction(async (tx) => {
      await tx.product.updateMany({
        where: { categoryId: id },
        data: { categoryId: null }
      });
      await tx.category.delete({ where: { id } });
    });
  } catch {
    redirect(withAdminCategoriesFeedback(returnTo, "error", "category_delete_failed"));
  }

  await writeAuditLog({
    action: "delete_category",
    entityType: "category",
    entityId: id,
    entityLabel: category.translations.find((item) => item.locale === "en")?.name ?? category.slug,
    before: {
      slug: category.slug,
      productCount
    },
    after: {
      deleted: true,
      affectedProductCount: productCount,
      productsMovedToUncategorized: true
    }
  });

  revalidatePath("/admin/categories");
  revalidatePath("/admin/products");
  revalidatePath("/products");
  redirect(withAdminCategoriesFeedback(returnTo, "saved", "category_deleted"));
}

export async function toggleCategoryStatus(formData: FormData) {
  const returnTo = safeAdminCategoriesReturnTo(formData.get("returnTo"));
  await requireSuperAdmin(returnTo);

  const id = text(formData.get("id"));
  if (!id) {
    redirect(withAdminCategoriesFeedback(returnTo, "error", "missing_required_fields"));
  }

  const isActive = text(formData.get("isActive")) === "true";

  const beforeCategory = await prisma.category.findUnique({
    where: { id },
    select: { id: true, slug: true, isActive: true }
  });
  if (!beforeCategory) {
    redirect(withAdminCategoriesFeedback(returnTo, "error", "category_not_found"));
  }

  try {
    await prisma.category.update({ where: { id }, data: { isActive } });
  } catch {
    redirect(withAdminCategoriesFeedback(returnTo, "error", "category_status_failed"));
  }

  await writeAuditLog({
    action: isActive ? "enable_category" : "disable_category",
    entityType: "category",
    entityId: id,
    entityLabel: beforeCategory?.slug,
    before: { isActive: beforeCategory?.isActive },
    after: { isActive }
  });

  revalidatePath("/admin/categories");
  revalidatePath(`/admin/categories/${id}/edit`);
  revalidatePath("/products");
  const saved = isActive ? "category_enabled" : "category_disabled";
  if (text(formData.get("editAfterToggle")) === "true") {
    redirect(categoryEditorFeedbackPath(id, returnTo, "saved", saved));
  }
  redirect(withAdminCategoriesFeedback(returnTo, "saved", saved));
}

export async function moveCategory(formData: FormData) {
  const returnTo = safeAdminCategoriesReturnTo(formData.get("returnTo"));
  await requireSuperAdmin(returnTo);

  const id = text(formData.get("id"));
  const direction = text(formData.get("direction"));
  if (!id || (direction !== "up" && direction !== "down")) {
    redirect(withAdminCategoriesFeedback(returnTo, "error", "category_order_unavailable"));
  }

  try {
    const result = await prisma.$transaction(
      async (tx) => {
        const current = await tx.category.findUnique({
          where: { id },
          select: { id: true, parentId: true, slug: true }
        });
        if (!current) return { status: "not-found" } as const;

        const siblings = await tx.category.findMany({
          where: { parentId: current.parentId },
          select: { id: true, parentId: true, sortOrder: true, createdAt: true },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }, { id: "asc" }]
        });
        const plan = getCategoryMovePlan(siblings, id, direction);
        if (!plan) return { status: "unavailable" } as const;

        const currentOrder = new Map(siblings.map((category) => [category.id, category.sortOrder]));
        const updates = plan.filter((category) => currentOrder.get(category.id) !== category.sortOrder);
        for (const category of updates) {
          await tx.category.update({
            where: { id: category.id },
            data: { sortOrder: category.sortOrder }
          });
        }

        return {
          status: "updated",
          slug: current.slug,
          parentId: current.parentId,
          beforeSortOrder: currentOrder.get(id),
          afterSortOrder: plan.find((item) => item.id === id)?.sortOrder
        } as const;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );

    if (result.status === "not-found") {
      redirect(withAdminCategoriesFeedback(returnTo, "error", "category_not_found"));
    }
    if (result.status === "unavailable") {
      redirect(withAdminCategoriesFeedback(returnTo, "error", "category_order_unavailable"));
    }

    await writeAuditLog({
      action: "move_category",
      entityType: "category",
      entityId: id,
      entityLabel: result.slug,
      before: { direction, parentId: result.parentId, sortOrder: result.beforeSortOrder },
      after: { direction, parentId: result.parentId, sortOrder: result.afterSortOrder }
    });
  } catch (error) {
    if (isNextRedirectError(error)) throw error;
    redirect(withAdminCategoriesFeedback(returnTo, "error", "category_order_failed"));
  }

  revalidatePath("/admin/categories");
  revalidatePath("/products");
  redirect(withAdminCategoriesFeedback(returnTo, "saved", "category_order_updated"));
}

function isNextRedirectError(error: unknown) {
  if (!error || typeof error !== "object" || !("digest" in error)) return false;
  return typeof error.digest === "string" && error.digest.startsWith("NEXT_REDIRECT");
}

function failedProductSaveState(
  previousState: ProductSaveState,
  intent: ReturnType<typeof productSaveIntent>,
  formError: string,
  fieldErrors?: Record<string, string>
): ProductSaveState {
  return {
    ok: false,
    revision: previousState.revision + 1,
    intent,
    formError,
    ...(fieldErrors ? { fieldErrors } : {})
  };
}

function scheduleProductPostResponse({
  trace,
  audit,
  revalidatePaths
}: {
  trace: ReturnType<typeof createProductSaveTrace>;
  audit: Parameters<typeof writeAuditLog>[0];
  revalidatePaths: string[];
}) {
  const task = async () => {
    trace.stage("post-response:audit:start");
    try {
      const written = await withProductSaveTimeout(
        writeAuditLog(audit),
        5_000,
        "post-response-audit"
      );
      if (written) trace.stage("post-response:audit:done");
      else trace.warn("post-response:audit:error");
    } catch (error) {
      trace.warn("post-response:audit:error", error);
    }

    trace.stage("post-response:revalidate:start");
    try {
      for (const path of revalidatePaths) revalidatePath(path);
      trace.stage("post-response:revalidate:done");
    } catch (error) {
      trace.warn("post-response:revalidate:error", error);
    }
  };

  try {
    after(task);
  } catch (error) {
    trace.warn("post-response:schedule:error", error);
    void task().catch((taskError: unknown) => trace.warn("post-response:error", taskError));
  }
}

export async function saveProduct(previousState: ProductSaveState, formData: FormData): Promise<ProductSaveState> {
  const id = text(formData.get("id"));
  const intent = productSaveIntent(formData, Boolean(id));
  const requestId = normalizeProductActionRequestId(text(formData.get("requestId"))) ?? randomUUID();
  const trace = createProductSaveTrace({ requestId, productId: id, intent });
  const errorPath = id ? `/admin/products/${id}/edit` : "/admin/products/new";
  trace.stage("start");
  trace.stage("auth:start");
  let actor: { id?: string | null; email?: string | null; role?: string | null };
  let auditRequestContext: AuditRequestContext;
  try {
    const [session, requestContext] = await withProductSaveTimeout(Promise.all([
      requireSuperAdmin(errorPath),
      captureAuditRequestContext()
    ]), 10_000, "auth", {
      slowMs: 3_000,
      onSlow: () => trace.warn("auth:slow")
    });
    actor = {
      id: session.user.id,
      email: session.user.email,
      role: session.user.role
    };
    auditRequestContext = requestContext;
    trace.stage("auth:done");
  } catch (error) {
    if (isNextRedirectError(error)) throw error;
    trace.error("auth:error", error);
    trace.stage("response:ready");
    return {
      ...failedProductSaveState(previousState, intent, productSaveErrorMessage(
        error instanceof ProductSaveTimeoutError ? "save_timeout" : "unknown_error"
      )),
      requestId
    };
  }

  try {
    const result = await saveProductAfterAuth(previousState, formData, {
      id,
      intent,
      trace,
      actor,
      auditRequestContext
    });
    trace.stage("response:ready");
    return { ...result, requestId };
  } catch (error) {
    trace.error("unknown:error", error);
    trace.stage("response:ready");
    return {
      ...failedProductSaveState(previousState, intent, productSaveErrorMessage(
        error instanceof ProductSaveTimeoutError ? "save_timeout" : "unknown_error"
      )),
      requestId
    };
  }
}

function isProductStatus(value: string): value is ProductStatus {
  return value === "DRAFT" || value === "ACTIVE" || value === "ARCHIVED";
}

export async function changeProductStatus(formData: FormData): Promise<ProductStatusActionResult> {
  const productId = text(formData.get("productId"));
  const intent = productStatusIntent(text(formData.get("intent")));
  const expectedStatusValue = text(formData.get("expectedCurrentStatus"));
  const requestId = normalizeProductActionRequestId(text(formData.get("requestId"))) ?? randomUUID();
  const trace = createProductSaveTrace({ requestId, productId, intent: intent ?? "invalid-status" });
  trace.stage("start");

  if (!productId || !intent || !isProductStatus(expectedStatusValue)) {
    trace.warn("validation:error");
    trace.stage("response:ready");
    return {
      ok: false,
      requestId,
      ...(intent ? { intent } : {}),
      message: "产品状态操作参数无效，请重新加载页面后重试。"
    };
  }

  const expectedCurrentStatus = expectedStatusValue;
  trace.stage("auth:start");
  let actor: { id?: string | null; email?: string | null; role?: string | null };
  let auditRequestContext: AuditRequestContext;
  try {
    const [session, requestContext] = await withProductSaveTimeout(
      Promise.all([
        requireSuperAdmin(`/admin/products/${productId}/edit`),
        captureAuditRequestContext()
      ]),
      10_000,
      "auth",
      { slowMs: 3_000, onSlow: () => trace.warn("auth:slow") }
    );
    actor = {
      id: session.user.id,
      email: session.user.email,
      role: session.user.role
    };
    auditRequestContext = requestContext;
    trace.stage("auth:done");
  } catch (error) {
    if (isNextRedirectError(error)) throw error;
    trace.error("auth:error", error);
    trace.stage("response:ready");
    return {
      ok: false,
      requestId,
      intent,
      message: error instanceof ProductSaveTimeoutError
        ? "身份验证超时，请重新加载页面后重试。"
        : "无法验证管理员权限，请重新登录后重试。"
    };
  }

  trace.stage("status-update:start");
  try {
    const product = await withProductSaveTimeout(
      prisma.product.findFirst({
        where: { id: productId, deletedAt: null },
        select: {
          id: true,
          slug: true,
          status: true,
          translations: {
            where: { locale: "en" },
            select: { name: true },
            take: 1
          }
        }
      }),
      8_000,
      "status-read",
      { slowMs: 2_000, onSlow: () => trace.warn("status-read:slow") }
    );
    if (!product) {
      trace.warn("status-update:not-found");
      trace.stage("response:ready");
      return { ok: false, requestId, intent, message: "产品不存在或已被删除。" };
    }
    if (product.status !== expectedCurrentStatus) {
      trace.warn("status-update:stale");
      trace.stage("response:ready");
      return {
        ok: false,
        requestId,
        intent,
        productId,
        productStatus: product.status,
        message: "产品状态已在其他页面发生变化，请重新加载后再操作。"
      };
    }

    const nextStatus = nextProductStatus(intent, product.status);
    if (!nextStatus) {
      trace.warn("status-update:invalid-transition");
      trace.stage("response:ready");
      return {
        ok: false,
        requestId,
        intent,
        productId,
        productStatus: product.status,
        message: "当前产品状态不支持此操作，请重新加载页面确认。"
      };
    }

    const updateResult = await withProductSaveTimeout(
      prisma.product.updateMany({
        where: { id: productId, status: expectedCurrentStatus, deletedAt: null },
        data: { status: nextStatus }
      }),
      8_000,
      "status-update",
      { slowMs: 2_000, onSlow: () => trace.warn("status-update:slow") }
    );
    if (updateResult.count !== 1) {
      trace.warn("status-update:stale");
      trace.stage("response:ready");
      return {
        ok: false,
        requestId,
        intent,
        productId,
        message: "产品状态刚刚发生变化，请重新加载后确认结果。"
      };
    }
    trace.stage("status-update:done");

    const message = productSaveSuccessMessage(intent, expectedCurrentStatus);
    scheduleProductPostResponse({
      trace,
      audit: {
        action: intent === "unpublish" ? "unpublish_product" : intent === "restore" ? "restore_product" : "archive_product",
        entityType: "product",
        entityId: productId,
        entityLabel: product.translations[0]?.name ?? product.slug,
        before: { status: expectedCurrentStatus },
        after: { status: nextStatus },
        metadata: { requestId },
        actor,
        requestContext: auditRequestContext
      },
      revalidatePaths: ["/admin/products", "/products"]
    });
    trace.stage("response:ready");
    return {
      ok: true,
      requestId,
      intent,
      message,
      productId,
      productStatus: nextStatus
    };
  } catch (error) {
    trace.error("status-update:error", error);
    trace.stage("response:ready");
    const updateTimedOut = error instanceof ProductSaveTimeoutError && error.stage === "status-update";
    return {
      ok: false,
      ...(updateTimedOut ? { uncertain: true } : {}),
      requestId,
      intent,
      productId,
      message: updateTimedOut
        ? "产品状态操作超时，结果暂时无法确认，请使用请求 ID 检查后再重试。"
        : error instanceof ProductSaveTimeoutError
          ? "产品状态读取超时，请稍后重试。"
          : "产品状态操作失败，请稍后重试。"
    };
  }
}

async function saveProductAfterAuth(
  previousState: ProductSaveState,
  formData: FormData,
  context: {
    id: string;
    intent: ReturnType<typeof productSaveIntent>;
    trace: ReturnType<typeof createProductSaveTrace>;
    actor: { id?: string | null; email?: string | null; role?: string | null };
    auditRequestContext: AuditRequestContext;
  }
): Promise<ProductSaveState> {
  const { id, intent, trace, actor, auditRequestContext } = context;

  const title = text(formData.get("title"));
  const type = text(formData.get("productType"));
  const categoryId = text(formData.get("categoryId")) || null;
  const priceEntryCurrencyInput = text(formData.get("priceEntryCurrency")).toUpperCase();
  const priceEntryAmount = text(formData.get("priceEntryAmount"));
  const currencyInput = text(formData.get("currency")).toUpperCase();
  const currency = allowedCurrencies.has(currencyInput) ? currencyInput : "USD";
  const requestedStatus = text(formData.get("status"));
  const imageUrl = text(formData.get("imageUrl"));
  const selectedImageMediaId = text(formData.get("selectedImageMediaId"));
  const selectedVideoMediaId = text(formData.get("selectedVideoMediaId"));
  const selectedAttachmentMediaId = text(formData.get("selectedAttachmentMediaId"));
  const sortOrder = parseSortOrder(formData.get("sortOrder"));
  const detailSections = parseProductDetailSections(formData);
  const stockQuantity = parseNonNegativeInt(formData.get("stockQuantity"));
  const trackInventory = text(formData.get("trackInventory")) === "on";
  const allowBackorder = text(formData.get("allowBackorder")) === "on";
  const lowStockThreshold = parseNonNegativeInt(formData.get("lowStockThreshold"), 5);
  const shouldPin = text(formData.get("isPinned")) === "on";
  const localizedProducts = routing.locales.map((locale) => readLocalizedProductInput(formData, locale));
  const englishProduct = localizedProducts.find((translation) => translation.locale === "en")!;
  const legacySlug = productLegacySlug(localizedProducts);
  trace.stage("read-form:done");

  let savedProductId = id;
  let uploadedVideoAdded = false;
  let uploadedAttachmentAdded = false;
  let validationContextError: unknown;
  trace.stage("validation-context:start");
  const saveContext = await withProductSaveTimeout(Promise.all([
    id
      ? prisma.product.findUnique({
        where: { id },
        select: {
          id: true,
          slug: true,
          type: true,
          status: true,
          basePriceCents: true,
          currency: true,
          stockQuantity: true,
          trackInventory: true,
          allowBackorder: true,
          lowStockThreshold: true,
          isPinned: true,
          pinnedAt: true,
          pinnedSort: true,
          categoryId: true,
          metadata: true,
          translations: {
            select: { locale: true, slug: true }
          }
        }
      }).then((value) => {
        trace.stage("validation-context:product:done");
        return value;
      })
      : Promise.resolve(null),
    getCurrencySettings().then((value) => {
      trace.stage("validation-context:currency:done");
      return value;
    }),
    categoryId
      ? prisma.category.findUnique({ where: { id: categoryId }, select: { id: true, isActive: true } }).then((value) => {
        trace.stage("validation-context:category:done");
        return value;
      })
      : Promise.resolve(null)
  ]).then(([beforeProduct, currencySettings, selectedCategory]) => ({
    beforeProduct,
    currencySettings,
    selectedCategory
  })), 10_000, "validation-context", {
    slowMs: 3_000,
    onSlow: () => trace.warn("validation-context:slow")
  }).catch((error: unknown) => {
    validationContextError = error;
    trace.error("validation-context:error", error);
    return null;
  });
  if (!saveContext) {
    return failedProductSaveState(
      previousState,
      intent,
      productSaveErrorMessage(validationContextError instanceof ProductSaveTimeoutError ? "save_timeout" : "unknown_error")
    );
  }
  trace.stage("validation-context:done");
  const { beforeProduct, currencySettings, selectedCategory } = saveContext;
  const currentStatus = beforeProduct?.status ?? requestedStatus;
  const status = statusForProductSaveIntent(intent, currentStatus);
  const categoryCanBeRetained = Boolean(
    selectedCategory?.isActive || (beforeProduct?.categoryId && beforeProduct.categoryId === categoryId)
  );
  const fieldErrors = validateProductSaveForm(formData, {
    requireProductId: Boolean(id),
    enabledCurrencies: currencySettings.enabledCurrencies,
    rates: currencySettings.rates,
    validCategoryIds: new Set(categoryCanBeRetained && selectedCategory ? [selectedCategory.id] : [])
  });
  trace.stage("validation:done");

  if (id && !beforeProduct) {
    fieldErrors.id = productSaveErrorMessage("product_not_found");
  }

  if (Object.keys(fieldErrors).length > 0) {
    return failedProductSaveState(previousState, intent, "保存失败，请检查标红字段。", fieldErrors);
  }

  for (const translation of localizedProducts) {
    if (!translation.name) continue;
    const slugError = productLocalizedSlugError(translation.slug);
    if (slugError) {
      fieldErrors[`translation_${translation.locale}_slug`] = slugError;
    }
  }
  if (Object.keys(fieldErrors).length > 0) {
    return failedProductSaveState(previousState, intent, "保存失败，请检查标红字段。", fieldErrors);
  }

  trace.stage("slug-check:start");
  if (beforeProduct && beforeProduct.slug !== legacySlug) {
    trace.event("slug-check:legacy-mismatch", {
      conflictCategory: "legacy_translation_mismatch",
      locale: "en",
      conflictSource: "product_translation"
    });
  }
  let slugCheckError: unknown;
  const activeLocalizedSlugs = localizedProducts.filter((translation) => translation.name).map((translation) => ({
    locale: translation.locale,
    slug: translation.slug
  }));
  const conflictingSlugs = await withProductSaveTimeout(findProductSlugConflicts({
    productId: id || undefined,
    legacySlug,
    localizedSlugs: activeLocalizedSlugs
  }), 8_000, "slug-check", {
    slowMs: 2_000,
    onSlow: () => trace.warn("slug-check:slow")
  }).catch((error: unknown) => {
    slugCheckError = error;
    trace.error("slug-check:error", error);
    return null;
  });
  if (!conflictingSlugs) {
    return failedProductSaveState(
      previousState,
      intent,
      productSaveErrorMessage(slugCheckError instanceof ProductSaveTimeoutError ? "save_timeout" : "unknown_error")
    );
  }
  trace.stage("slug-check:done");
  if (conflictingSlugs.length) {
    logProductSlugConflicts(trace, "slug-check:conflict", conflictingSlugs);
    const feedback = productSlugConflictFeedback(conflictingSlugs);
    return failedProductSaveState(previousState, intent, feedback.formError, feedback.fieldErrors);
  }

  if (!isCurrencyCode(priceEntryCurrencyInput) || !currencySettings.enabledCurrencies.includes(priceEntryCurrencyInput)) {
    return {
      ok: false,
      revision: previousState.revision + 1,
      intent,
      fieldErrors: { priceEntryCurrency: productSaveErrorMessage("invalid_price_entry") },
      formError: productSaveErrorMessage("invalid_price_entry")
    };
  }
  const entryMinor = parseMoneyToMinor(priceEntryAmount, priceEntryCurrencyInput);
  if (entryMinor === null) {
    return {
      ok: false,
      revision: previousState.revision + 1,
      intent,
      fieldErrors: { priceEntryAmount: productSaveErrorMessage("invalid_price_entry") },
      formError: productSaveErrorMessage("invalid_price_entry")
    };
  }
  const entryRate = priceEntryCurrencyInput === "USD" ? 1 : currencySettings.rates[priceEntryCurrencyInput];
  if (typeof entryRate !== "number" || !Number.isFinite(entryRate) || entryRate <= 0) {
    const errorCode = `missing_exchange_rate_${priceEntryCurrencyInput}`;
    return {
      ok: false,
      revision: previousState.revision + 1,
      intent,
      fieldErrors: { priceEntryCurrency: productSaveErrorMessage(errorCode) },
      formError: productSaveErrorMessage(errorCode)
    };
  }
  const basePriceCents = priceEntryCurrencyInput === "USD"
    ? entryMinor
    : BigInt(Math.round((minorToMajor(entryMinor, priceEntryCurrencyInput) / entryRate) * 100));
  const existingOverrides = readPriceOverrides(beforeProduct?.metadata);
  const priceOverridesMinor: Partial<Record<CurrencyCode, string>> = Object.fromEntries(
    Object.entries(existingOverrides).map(([code, amount]) => [code, amount?.toString()])
  );
  for (const code of supportedCurrencyCodes) {
    if (code === "USD" || code === priceEntryCurrencyInput) continue;
    const field = formData.get(`priceOverride_${code}`);
    if (field === null) continue;
    const raw = text(field);
    if (!raw) {
      delete priceOverridesMinor[code];
      continue;
    }
    const parsed = parseMoneyToMinor(raw, code);
    if (parsed === null) {
      return {
        ok: false,
        revision: previousState.revision + 1,
        intent,
        fieldErrors: { [`priceOverride_${code}`]: productSaveErrorMessage("invalid_price_override") },
        formError: productSaveErrorMessage("invalid_price_override")
      };
    }
    priceOverridesMinor[code] = parsed.toString();
  }
  if (priceEntryCurrencyInput !== "USD") {
    priceOverridesMinor[priceEntryCurrencyInput] = entryMinor.toString();
  }

  let selectedImage: Awaited<ReturnType<typeof getMediaItem>> = null;
  let selectedVideo: Awaited<ReturnType<typeof getMediaItem>> = null;
  let selectedAttachment: Awaited<ReturnType<typeof getMediaItem>> = null;
  trace.stage("media-lookup:start");
  try {
    [selectedImage, selectedVideo, selectedAttachment] = await withProductSaveTimeout(Promise.all([
      selectedImageMediaId ? getMediaItem("image", selectedImageMediaId) : null,
      selectedVideoMediaId ? getMediaItem("video", selectedVideoMediaId) : null,
      selectedAttachmentMediaId ? getMediaItem("attachment", selectedAttachmentMediaId) : null
    ]), 10_000, "media-lookup", {
      slowMs: 3_000,
      onSlow: () => trace.warn("media-lookup:slow")
    });
    trace.stage("media-lookup:done");
  } catch (error) {
    trace.error("media-lookup:error", error);
    return failedProductSaveState(
      previousState,
      intent,
      productSaveErrorMessage(error instanceof ProductSaveTimeoutError ? "save_timeout" : "unknown_error")
    );
  }

  let uploadedVideo: Awaited<ReturnType<typeof maybeSaveUpload>> = null;
  let uploadedAttachment: Awaited<ReturnType<typeof maybeSaveUpload>> = null;
  trace.stage("upload-processing:start");
  try {
    [uploadedVideo, uploadedAttachment] = await withProductSaveTimeout(Promise.all([
      maybeSaveUpload(formData, "videoFile", "videos"),
      maybeSaveUpload(formData, "attachmentFile", "attachments")
    ]), 10_000, "upload-processing", {
      slowMs: 3_000,
      onSlow: () => trace.warn("upload-processing:slow")
    });
    uploadedVideoAdded = Boolean(uploadedVideo);
    uploadedAttachmentAdded = Boolean(uploadedAttachment);
    trace.stage("upload-processing:done");
  } catch (error) {
    trace.error("upload-processing:error", error);
    if (
      error instanceof Error &&
      ["unsupported_file_type", "file_too_large", "invalid_file_content", "invalid_file_name", "invalid_file_path"].includes(error.message)
    ) {
      return failedProductSaveState(previousState, intent, productSaveErrorMessage(error.message));
    }
    return failedProductSaveState(
      previousState,
      intent,
      productSaveErrorMessage(error instanceof ProductSaveTimeoutError ? "save_timeout" : "unknown_error")
    );
  }

  trace.stage("transaction:start");
  const transactionSlowTimer = setTimeout(() => trace.warn("transaction:slow"), 5_000);
  let transactionConflictContext: ProductSlugConflict = {
    category: "legacy_current",
    locale: "en",
    source: "products"
  };
  try {
    await prisma.$transaction(async (tx) => {
      const existing = id
        ? await tx.product.findUnique({
            where: { id },
            select: { metadata: true }
          })
        : null;
      const existingMetadata = parseMetadata(existing?.metadata);
      const media = [
        ...(existingMetadata.media ?? []),
        ...(selectedVideo
          ? [{ id: randomUUID(), kind: "video" as const, fileName: selectedVideo.displayName || selectedVideo.fileName, originalFileName: selectedVideo.fileName, mimeType: selectedVideo.contentType, url: selectedVideo.publicUrl, contentType: selectedVideo.contentType, size: selectedVideo.size ?? 0, source: "mediaLibrary" as const, libraryMediaId: selectedVideo.id }]
          : []),
        ...(selectedAttachment
          ? [{ id: randomUUID(), kind: "attachment" as const, fileName: selectedAttachment.displayName || selectedAttachment.fileName, originalFileName: selectedAttachment.fileName, mimeType: selectedAttachment.contentType, url: selectedAttachment.publicUrl, contentType: selectedAttachment.contentType, size: selectedAttachment.size ?? 0, source: "mediaLibrary" as const, libraryMediaId: selectedAttachment.id }]
          : []),
        ...(uploadedVideo
          ? [
              {
                ...uploadedVideo,
                kind: "video" as const
              }
            ]
          : []),
        ...(uploadedAttachment
          ? [
              {
                ...uploadedAttachment,
                kind: "attachment" as const
              }
            ]
          : [])
      ];
      const metadata: ProductMetadata = {
        ...existingMetadata,
        sortOrder,
        priceOverridesMinor,
        seo: {
          title: englishProduct.seoTitle,
          description: englishProduct.metaDescription,
          focusKeyword: englishProduct.focusKeyword,
          tags: englishProduct.seoTags
        },
        detailSections,
        media
      };
      const product = id
        ? await tx.product.update({
            where: { id },
            data: {
              categoryId,
              slug: legacySlug,
              type: type as "PHYSICAL" | "DIGITAL" | "SERVICE",
              status,
              basePriceCents,
              currency,
              stockQuantity,
              trackInventory,
              allowBackorder,
              lowStockThreshold,
              ...(shouldPin && !beforeProduct?.isPinned
                ? {
                    isPinned: true,
                    pinnedAt: new Date(),
                    pinnedSort: await nextFirstPinnedSort(tx)
                  }
                : !shouldPin
                  ? {
                      isPinned: false,
                      pinnedAt: null,
                      pinnedSort: null
                    }
                  : {}),
              metadata: metadata as Prisma.InputJsonValue
            }
          })
        : await tx.product.create({
            data: {
              categoryId,
              slug: legacySlug,
              type: type as "PHYSICAL" | "DIGITAL" | "SERVICE",
              status: "DRAFT",
              basePriceCents,
              currency,
              stockQuantity,
              trackInventory,
              allowBackorder,
              lowStockThreshold,
              ...(shouldPin
                ? {
                    isPinned: true,
                    pinnedAt: new Date(),
                    pinnedSort: await nextFirstPinnedSort(tx)
                  }
                : {}),
              metadata: metadata as Prisma.InputJsonValue
            }
          });
      savedProductId = product.id;
      trace.stage("transaction:product:done");

      trace.stage("transaction:translations:start");
      for (const translation of localizedProducts) {
        if (translation.name) {
          const oldSlug = beforeProduct?.translations.find((item) => item.locale === translation.locale)?.slug;
          const redirectPlan = productSlugRedirectPlan(oldSlug, translation.slug);
          await tx.productSlugRedirect.deleteMany({
            where: { productId: product.id, locale: translation.locale, oldSlug: redirectPlan.reusedSlugToDelete }
          });
          transactionConflictContext = {
            category: "translation_current",
            locale: translation.locale,
            source: "product_translations"
          };
          await tx.productTranslation.upsert({
            where: {
              productId_locale: {
                productId: product.id,
                locale: translation.locale
              }
            },
            update: {
              name: translation.name,
              slug: translation.slug,
              shortDescription: translation.shortDescription || null,
              description: translation.description || null,
              seoTitle: translation.seoTitle || null,
              metaDescription: translation.metaDescription || null,
              focusKeyword: translation.focusKeyword || null,
              seoTags: translation.seoTags.length ? translation.seoTags : Prisma.DbNull
            },
            create: {
              productId: product.id,
              locale: translation.locale,
              name: translation.name,
              slug: translation.slug,
              shortDescription: translation.shortDescription || null,
              description: translation.description || null,
              seoTitle: translation.seoTitle || null,
              metaDescription: translation.metaDescription || null,
              focusKeyword: translation.focusKeyword || null,
              seoTags: translation.seoTags.length ? translation.seoTags : Prisma.DbNull
            }
          });
          if (redirectPlan.oldSlugToCreate) {
            transactionConflictContext = {
              category: "redirect_history",
              locale: translation.locale,
              source: "product_slug_redirects"
            };
            await tx.productSlugRedirect.create({
              data: { productId: product.id, locale: translation.locale, oldSlug: redirectPlan.oldSlugToCreate }
            });
          }
        } else if (id && translation.locale !== "en") {
          await Promise.all([
            tx.productTranslation.deleteMany({ where: { productId: product.id, locale: translation.locale } }),
            tx.productSlugRedirect.deleteMany({ where: { productId: product.id, locale: translation.locale } })
          ]);
        }
      }
      trace.stage("transaction:translations:done");

      trace.stage("transaction:images:start");
      const existingImageCount = await tx.productImage.count({
        where: {
          productId: product.id
        }
      });
      const newImages = [
        ...(imageUrl
          ? [
              {
                id: randomUUID(),
                url: imageUrl,
                metadata: selectedImage && selectedImage.publicUrl === imageUrl
                  ? { source: "mediaLibrary", libraryMediaId: selectedImage.id, displayName: selectedImage.displayName, originalFileName: selectedImage.fileName, alt: selectedImage.alt, title: selectedImage.title, caption: selectedImage.caption, description: selectedImage.description, imageOptimization: selectedImage.imageOptimization }
                  : {}
              }
            ]
          : [])
      ];

      if (newImages.length) {
        await Promise.all(newImages.map((image, index) => tx.productImage.create({ data: {
            productId: product.id,
            url: image.url,
            alt: selectedImage?.alt || title,
            sortOrder: existingImageCount + index,
            isPrimary: existingImageCount === 0 && index === 0,
            metadata: image.metadata as Prisma.InputJsonValue
          } })));
      }
      trace.stage("transaction:images:done");
    }, {
      maxWait: 5_000,
      timeout: 20_000
    });
    trace.stage("transaction:done");
  } catch (error) {
    trace.error("transaction:error", error);
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const target = prismaUniqueTarget(error);
      trace.event("slug-check:p2002", {
        conflictCategory: transactionConflictContext.category,
        locale: transactionConflictContext.locale,
        conflictSource: transactionConflictContext.source,
        uniqueTarget: target.join("+") || "unknown"
      });
      const feedback = productSlugConflictFeedback([transactionConflictContext]);
      return failedProductSaveState(
        previousState,
        intent,
        feedback.formError,
        feedback.fieldErrors
      );
    }
    const timedOut = error instanceof Prisma.PrismaClientKnownRequestError && ["P2024", "P2028"].includes(error.code);
    return failedProductSaveState(
      previousState,
      intent,
      productSaveErrorMessage(timedOut ? "save_timeout" : "unknown_error")
    );
  } finally {
    clearTimeout(transactionSlowTimer);
  }

  const localizedSlugs = Object.fromEntries(
    localizedProducts
      .filter((item) => item.name)
      .map((item) => [item.locale, item.slug])
  );
  scheduleProductPostResponse({
    trace,
    audit: {
      action: id ? "update_product" : "create_product",
      entityType: "product",
      entityId: savedProductId,
      entityLabel: title,
      before: beforeProduct,
      after: {
        title,
        slug: legacySlug,
        localizedSlugs,
        type,
        status,
        basePriceCents,
        currency,
        stockQuantity,
        trackInventory,
        allowBackorder,
        lowStockThreshold,
        isPinned: shouldPin,
        categoryId,
        imageAdded: Boolean(imageUrl),
        uploadedVideo: uploadedVideoAdded,
        uploadedAttachment: uploadedAttachmentAdded
      },
      actor,
      requestContext: auditRequestContext
    },
    revalidatePaths: ["/admin/products", "/products"]
  });

  return {
    ok: true,
    revision: previousState.revision + 1,
    intent,
    message: productSaveSuccessMessage(intent, currentStatus),
    productId: savedProductId,
    productStatus: status,
    productTitle: title,
    localizedSlugs
  };
}

export async function deleteProduct(formData: FormData) {
  const returnTo = safeAdminProductsReturnTo(formData.get("returnTo"));
  const session = await requireSuperAdmin(returnTo);

  const id = text(formData.get("id"));
  if (!id) {
    redirect(withAdminProductsFeedback(returnTo, "error", "missing_required_fields"));
  }

  const product = await prisma.product.findFirst({
    where: { id, deletedAt: null },
    select: {
      id: true,
      slug: true,
      status: true,
      basePriceCents: true,
      currency: true,
      stockQuantity: true,
      isPinned: true,
      pinnedAt: true,
      pinnedSort: true,
      translations: {
        where: { locale: "en" },
        select: { name: true }
      }
    }
  });

  if (!product) {
    redirect(withAdminProductsFeedback(returnTo, "error", "missing_required_fields"));
  }

  const deletedAt = new Date();
  await prisma.product.update({
    where: { id },
    data: {
      deletedAt,
      deletedById: session.user.id,
      isPinned: false,
      pinnedAt: null,
      pinnedSort: null
    }
  });
  await writeAuditLog({
    action: "soft_delete_product",
    entityType: "product",
    entityId: id,
    entityLabel: product.translations[0]?.name ?? product.slug,
    before: product,
    after: {
      deletedAt,
      deletedById: session.user.id,
      isPinned: false,
      pinnedAt: null,
      pinnedSort: null
    },
    metadata: {
      productId: id,
      productName: product.translations[0]?.name ?? product.slug,
      deletedAt
    }
  });

  revalidatePath("/admin/products");
  revalidatePath("/admin/products/deleted");
  revalidatePath("/products");
  redirect(withAdminProductsFeedback(returnTo, "saved", "product_deleted"));
}

export async function restoreProduct(formData: FormData) {
  const returnTo = safeDeletedProductsReturnTo(formData.get("returnTo"));
  const session = await requireSuperAdmin(returnTo);

  const id = text(formData.get("id"));
  if (!id) {
    redirect(withDeletedProductsFeedback(returnTo, "error", "missing_required_fields"));
  }

  const [product, languageSettings] = await Promise.all([
    prisma.product.findFirst({
      where: { id, deletedAt: { not: null } },
      select: {
        id: true,
        slug: true,
        status: true,
        deletedAt: true,
        deletedById: true,
        isPinned: true,
        pinnedAt: true,
        pinnedSort: true,
        translations: { select: { locale: true, name: true } }
      }
    }),
    getSiteLanguageSettings()
  ]);

  if (!product) {
    redirect(withDeletedProductsFeedback(returnTo, "error", "missing_required_fields"));
  }

  const restoredAt = new Date();
  const productName = resolveAdminLocalizedTitle(product.translations, languageSettings.defaultLocale, product.slug);
  let restored: { count: number };
  try {
    restored = await prisma.product.updateMany({
      where: { id, deletedAt: { not: null } },
      data: {
        deletedAt: null,
        deletedById: null,
        status: "DRAFT",
        isPinned: false,
        pinnedAt: null,
        pinnedSort: null
      }
    });
  } catch (error) {
    const code = error instanceof Prisma.PrismaClientKnownRequestError ? error.code : "unknown_error";
    console.error("Product restore failed", { productId: id, code });
    redirect(withDeletedProductsFeedback(returnTo, "error", "product_restore_failed"));
  }
  if (restored.count !== 1) {
    redirect(withDeletedProductsFeedback(returnTo, "error", "missing_required_fields"));
  }

  await writeAuditLog({
    action: "restore_product",
    entityType: "product",
    entityId: id,
    entityLabel: productName,
    before: product,
    after: {
      status: "DRAFT",
      deletedAt: null,
      deletedById: null,
      isPinned: false,
      pinnedAt: null,
      pinnedSort: null
    },
    metadata: {
      productId: id,
      productName,
      restoredAt,
      restoredById: session.user.id,
      originalStatus: product.status
    }
  });

  revalidatePath("/admin/products");
  revalidatePath("/admin/products/deleted");
  revalidatePath("/products");
  redirect(withDeletedProductsFeedback(returnTo, "saved", "product_restored"));
}

export async function permanentlyDeleteProduct(formData: FormData) {
  const returnTo = safeDeletedProductsReturnTo(formData.get("returnTo"));
  const session = await requireSuperAdmin(returnTo);
  const id = text(formData.get("id"));
  const confirmationName = text(formData.get("confirmationName"));
  if (!id) redirect(withDeletedProductsFeedback(returnTo, "error", "missing_required_fields"));
  if (!confirmationName) redirect(withDeletedProductsFeedback(returnTo, "error", "confirmation_required"));

  let context: Awaited<ReturnType<typeof getPermanentProductDeleteContext>>;
  try {
    context = await getPermanentProductDeleteContext(id);
  } catch (error) {
    if (error instanceof PermanentProductDeleteError) {
      redirect(withDeletedProductsFeedback(returnTo, "error", error.code === "not_found" ? "permanent_not_found" : "product_not_deleted"));
    }
    redirect(withDeletedProductsFeedback(returnTo, "error", "permanent_delete_failed"));
  }
  if (confirmationName !== context.identity.name) {
    redirect(withDeletedProductsFeedback(returnTo, "error", "confirmation_mismatch"));
  }

  let deletedCount = 0;
  try {
    deletedCount = await prisma.$transaction(async (tx) => {
      const deleted = await tx.product.deleteMany({ where: { id, deletedAt: { not: null } } });
      return deleted.count;
    });
  } catch (error) {
    const code = error instanceof Prisma.PrismaClientKnownRequestError ? error.code : "unknown_error";
    console.error("Permanent product database deletion failed", { productId: id, code });
    redirect(withDeletedProductsFeedback(returnTo, "error", code === "P2003" ? "permanent_delete_conflict" : "permanent_delete_failed"));
  }
  if (deletedCount !== 1) {
    const current = await prisma.product.findUnique({ where: { id }, select: { deletedAt: true } });
    redirect(withDeletedProductsFeedback(returnTo, "error", current ? "product_not_deleted" : "permanent_not_found"));
  }

  let refreshedFiles = {
    deletableUrls: [] as string[],
    skippedUrls: [...context.fileAnalysis.localCandidateUrls]
  };
  let cleanup: ProductFileCleanupResult = {
    deleted: [],
    missing: [],
    skipped: [],
    failed: []
  };
  try {
    refreshedFiles = await refreshDeletableProductFiles(context.fileAnalysis, id);
    cleanup = await deleteSafeProductFiles(refreshedFiles.deletableUrls, getUploadBaseDir());
  } catch (error) {
    const code = error instanceof Prisma.PrismaClientKnownRequestError
      ? error.code
      : "reference_check_failed";
    cleanup.failed.push({ url: "[product-file-reference-check]", code });
    console.error("Permanent product file reference check failed", { productId: id, code });
  }
  const cleanedUrls = new Set([...cleanup.deleted, ...cleanup.missing]);
  for (const image of context.product.images) {
    if (!cleanedUrls.has(image.url)) continue;
    try {
      await removeMediaImageManifestEntry(image.url);
    } catch {
      cleanup.failed.push({ url: image.url, code: "manifest_cleanup_failed" });
    }
  }
  if (cleanup.failed.length) {
    console.error("Permanent product file cleanup completed with warnings", {
      productId: id,
      failures: cleanup.failed.map((item) => item.code)
    });
  }

  const permanentlyDeletedAt = new Date();
  const permanentDeleteAuditWritten = await writeAuditLog({
    action: "permanently_delete_product",
    entityType: "product",
    entityId: id,
    entityLabel: context.identity.name,
    before: {
      id: context.product.id,
      name: context.identity.name,
      slug: context.product.slug,
      localizedSlugs: context.product.translations.map((item) => ({ locale: item.locale, slug: item.slug })),
      type: context.product.type,
      status: context.product.status,
      basePriceCents: context.product.basePriceCents,
      currency: context.product.currency,
      stockQuantity: context.product.stockQuantity,
      deletedAt: context.product.deletedAt,
      deletedById: context.product.deletedById,
      createdAt: context.product.createdAt,
      updatedAt: context.product.updatedAt,
      categoryId: context.product.categoryId,
      imageCount: context.impact.images,
      variantCount: context.impact.variants,
      reviewCount: context.impact.reviews,
      reviewEditRequestCount: context.impact.reviewEditRequests,
      cartItemCount: context.impact.cartItems,
      orderItemCount: context.impact.orderItems
    },
    after: {
      permanentlyDeleted: true,
      permanentlyDeletedAt,
      permanentlyDeletedById: session.user.id,
      databaseDeleteCompleted: true
    },
    metadata: {
      impact: context.impact,
      localFileCandidates: context.fileAnalysis.localCandidateUrls,
      localFilesDeleted: cleanup.deleted,
      localFilesMissing: cleanup.missing,
      localFilesSkipped: [...refreshedFiles.skippedUrls, ...cleanup.skipped.map((item) => item.url)],
      localFileFailures: cleanup.failed,
      sharedMediaReferences: context.impact.sharedMediaReferences,
      historicalOrderItemsPreserved: context.impact.orderItems
    },
    actor: { id: session.user.id, email: session.user.email, role: session.user.role }
  });
  if (!permanentDeleteAuditWritten) {
    console.error("Permanent product deletion audit could not be persisted", { productId: id });
  }

  revalidatePath("/admin/products");
  revalidatePath("/admin/products/deleted");
  revalidatePath("/products");
  redirect(withDeletedProductsFeedback(
    returnTo,
    "saved",
    cleanup.failed.length ? "product_permanently_deleted_with_file_warnings" : "product_permanently_deleted"
  ));
}

export async function toggleProductStatus(formData: FormData) {
  const returnTo = safeAdminProductsReturnTo(formData.get("returnTo"));
  await requireSuperAdmin(returnTo);

  const id = text(formData.get("id"));
  if (!id) {
    redirect(withAdminProductsFeedback(returnTo, "error", "missing_required_fields"));
  }

  const status = text(formData.get("status")) === "ACTIVE" ? "ACTIVE" : "DRAFT";

  const beforeProduct = await prisma.product.findUnique({
    where: { id },
    include: {
      translations: true,
      images: {
        orderBy: {
          sortOrder: "asc"
        }
      }
    }
  });

  if (!beforeProduct) {
    redirect(withAdminProductsFeedback(returnTo, "error", "missing_required_fields"));
  }

  if (status === "ACTIVE") {
    const [cartSettings, contactSettings, siteLanguageSettings] = await Promise.all([
      getCartSettings(),
      getContactSettings(),
      getSiteLanguageSettings()
    ]);
    const readiness = buildProductReadiness(
      {
        ...beforeProduct,
        status: "ACTIVE"
      },
      {
        cartSettings,
        contactSettings,
        siteLanguageSettings
      }
    );

    if (readiness.blockers > 0) {
      redirect(`/admin/products/${id}/publish-check?error=publish_blocked`);
    }
  }

  await prisma.product.update({
    where: {
      id
    },
    data: {
      status
    }
  });

  await writeAuditLog({
    action: status === "ACTIVE" ? "publish_product" : "unpublish_product",
    entityType: "product",
    entityId: id,
    entityLabel: beforeProduct?.slug,
    before: { status: beforeProduct?.status },
    after: { status }
  });

  revalidatePath("/admin/products");
  revalidatePath("/products");
  redirect(withAdminProductsFeedback(returnTo, "saved", status === "ACTIVE" ? "product_published" : "product_unpublished"));
}

export async function toggleProductPinned(formData: FormData) {
  const returnTo = safeAdminProductsReturnTo(formData.get("returnTo"));
  await requireSuperAdmin(returnTo);

  const id = text(formData.get("id"));
  const shouldPin = text(formData.get("isPinned")) === "true";

  if (!id) {
    redirect(withAdminProductsFeedback(returnTo, "error", "missing_required_fields"));
  }

  const beforeProduct = await prisma.product.findUnique({
    where: { id },
    select: { id: true, slug: true, isPinned: true, pinnedAt: true, pinnedSort: true, deletedAt: true }
  });

  if (!beforeProduct || beforeProduct.deletedAt) {
    redirect(withAdminProductsFeedback(returnTo, "error", "missing_required_fields"));
  }

  const nextPinnedSort = shouldPin ? await nextFirstPinnedSort() : null;

  await prisma.product.update({
    where: { id },
    data: shouldPin
      ? {
          isPinned: true,
          pinnedAt: new Date(),
          pinnedSort: nextPinnedSort
        }
      : {
          isPinned: false,
          pinnedAt: null,
          pinnedSort: null
        }
  });

  await writeAuditLog({
    action: shouldPin ? "pin_product" : "unpin_product",
    entityType: "product",
    entityId: id,
    entityLabel: beforeProduct.slug,
    before: beforeProduct,
    after: { isPinned: shouldPin, pinnedSort: nextPinnedSort }
  });

  revalidatePath("/admin/products");
  revalidatePath(`/admin/products/${id}/edit`);
  revalidatePath("/products");
  redirect(withAdminProductsFeedback(returnTo, "saved", shouldPin ? "product_pinned" : "product_unpinned"));
}

export async function movePinnedProduct(formData: FormData) {
  const returnTo = safeAdminProductsReturnTo(formData.get("returnTo"));
  await requireSuperAdmin(returnTo);

  const id = text(formData.get("id"));
  const direction = text(formData.get("direction"));

  if (!id || !["up", "down"].includes(direction)) {
    redirect(withAdminProductsFeedback(returnTo, "error", "missing_required_fields"));
  }

  const pinnedProducts = await prisma.product.findMany({
    where: { isPinned: true, deletedAt: null },
    select: {
      id: true,
      slug: true,
      pinnedSort: true,
      pinnedAt: true,
      updatedAt: true,
      createdAt: true
    }
  });
  const orderedPinnedProducts = pinnedProducts.sort((left, right) => {
    const leftHasSort = left.pinnedSort !== null;
    const rightHasSort = right.pinnedSort !== null;
    if (leftHasSort !== rightHasSort) return leftHasSort ? -1 : 1;
    if (left.pinnedSort !== right.pinnedSort) return (left.pinnedSort ?? 0) - (right.pinnedSort ?? 0);
    const pinnedAt = (right.pinnedAt?.getTime() ?? 0) - (left.pinnedAt?.getTime() ?? 0);
    if (pinnedAt !== 0) return pinnedAt;
    const updatedAt = right.updatedAt.getTime() - left.updatedAt.getTime();
    if (updatedAt !== 0) return updatedAt;
    return right.createdAt.getTime() - left.createdAt.getTime();
  });
  const currentIndex = orderedPinnedProducts.findIndex((product) => product.id === id);
  const targetIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;

  if (currentIndex < 0 || targetIndex < 0 || targetIndex >= orderedPinnedProducts.length) {
    redirect(withAdminProductsFeedback(returnTo, "error", "pinned_sort_unavailable"));
  }

  const reorderedProducts = [...orderedPinnedProducts];
  const [currentProduct] = reorderedProducts.splice(currentIndex, 1);
  reorderedProducts.splice(targetIndex, 0, currentProduct);
  const targetProduct = orderedPinnedProducts[targetIndex];

  await prisma.$transaction(reorderedProducts.map((product, index) => prisma.product.update({
    where: { id: product.id },
    data: { pinnedSort: index }
  })));

  await writeAuditLog({
    action: "sort_pinned_products",
    entityType: "product",
    entityId: id,
    entityLabel: currentProduct.slug,
    after: {
      direction,
      swappedWith: targetProduct.id
    }
  });

  revalidatePath("/admin/products");
  revalidatePath("/products");
  redirect(withAdminProductsFeedback(returnTo, "saved", "product_pinned_sorted"));
}

export type ProductMediaActionResult = {
  ok: boolean;
  message: string;
};

function productMediaActionError(error: unknown): ProductMediaActionResult {
  console.error("Product media action failed", {
    name: error instanceof Error ? error.name : "UnknownError",
    code: error instanceof Prisma.PrismaClientKnownRequestError ? error.code : "unknown_error"
  });
  return { ok: false, message: "图片操作失败，请稍后再试。" };
}

export async function deleteProductMedia(formData: FormData): Promise<ProductMediaActionResult> {
  await requireSuperAdmin("/admin/products");

  const productId = text(formData.get("productId"));
  const mediaId = text(formData.get("mediaId"));
  const kind = text(formData.get("kind"));

  if (!productId || !mediaId) {
    return { ok: false, message: "缺少产品或媒体资料，请刷新页面后重试。" };
  }

  if (!["image", "video", "attachment"].includes(kind)) {
    return { ok: false, message: "不支持的媒体类型。" };
  }

  try {
    if (kind === "image") {
      const image = await prisma.productImage.findFirst({
        where: {
          id: mediaId,
          productId
        },
        select: {
          url: true,
          isPrimary: true,
          metadata: true
        }
      });
      if (!image) {
        return { ok: false, message: "找不到指定图片，请刷新页面后重试。" };
      }

      await prisma.$transaction(async (tx) => {
        await tx.productImage.delete({
          where: {
            id: mediaId
          }
        });

        if (image.isPrimary) {
          const nextPrimary = await tx.productImage.findFirst({
            where: { productId },
            orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }]
          });

          if (nextPrimary) {
            await tx.productImage.update({
              where: { id: nextPrimary.id },
              data: { isPrimary: true }
            });
          }
        }
      });
      const imageMetadata = parseMetadata(image.metadata);
      if (imageMetadata.source !== "mediaLibrary") await deletePublicUpload(image.url);
      await writeAuditLog({
        action: "update_product_images",
        entityType: "product",
        entityId: productId,
        entityLabel: mediaId,
        before: { imageUrl: image.url },
        after: { deleted: true }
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
        return { ok: false, message: "找不到指定产品，请刷新页面后重试。" };
      }
      const metadata = parseMetadata(product.metadata);
      const mediaItem = (metadata.media ?? []).find((item) => item.id === mediaId);
      await prisma.product.update({
        where: {
          id: productId
        },
        data: {
          metadata: {
            ...metadata,
            media: (metadata.media ?? []).filter((item) => item.id !== mediaId)
          } as Prisma.InputJsonValue
        }
      });
      if (mediaItem && mediaItem.source !== "mediaLibrary") {
        await deletePublicUpload(mediaItem.url);
      }
      await writeAuditLog({
        action: "update_product_media",
        entityType: "product",
        entityId: productId,
        entityLabel: mediaItem?.fileName ?? mediaId,
        before: mediaItem,
        after: { deleted: true }
      });
    }
  } catch (error) {
    return productMediaActionError(error);
  }

  revalidatePath("/admin/products");
  revalidatePath(`/admin/products/${productId}/edit`);
  revalidatePath("/products");
  return { ok: true, message: kind === "image" ? "产品图片已删除。" : "媒体文件已删除。" };
}

export async function setPrimaryProductImage(formData: FormData): Promise<ProductMediaActionResult> {
  const productId = text(formData.get("productId"));
  await requireSuperAdmin(productId ? `/admin/products/${productId}/edit` : "/admin/products");

  const imageId = text(formData.get("imageId"));
  if (!productId || !imageId) {
    return { ok: false, message: "缺少产品或图片资料，请刷新页面后重试。" };
  }

  try {
    const image = await prisma.productImage.findFirst({
      where: { id: imageId, productId },
      select: { id: true, url: true }
    });
    if (!image) {
      return { ok: false, message: "找不到指定图片，请刷新页面后重试。" };
    }

    await prisma.$transaction([
      prisma.productImage.updateMany({
        where: { productId },
        data: { isPrimary: false }
      }),
      prisma.productImage.update({
        where: { id: imageId },
        data: { isPrimary: true }
      })
    ]);

    await writeAuditLog({
      action: "set_primary_product_image",
      entityType: "product",
      entityId: productId,
      entityLabel: imageId,
      after: { imageUrl: image.url }
    });
  } catch (error) {
    return productMediaActionError(error);
  }

  revalidatePath("/admin/products");
  revalidatePath(`/admin/products/${productId}/edit`);
  revalidatePath("/products");
  return { ok: true, message: "主图已更新。" };
}

export async function moveProductImage(formData: FormData): Promise<ProductMediaActionResult> {
  const productId = text(formData.get("productId"));
  await requireSuperAdmin(productId ? `/admin/products/${productId}/edit` : "/admin/products");

  const imageId = text(formData.get("imageId"));
  const direction = text(formData.get("direction"));
  if (!productId || !imageId || !["up", "down"].includes(direction)) {
    return { ok: false, message: "缺少图片排序资料，请刷新页面后重试。" };
  }

  try {
    const images = await prisma.productImage.findMany({
      where: { productId },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: { id: true, sortOrder: true }
    });
    const currentIndex = images.findIndex((image) => image.id === imageId);
    const targetIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;

    if (currentIndex < 0 || targetIndex < 0 || targetIndex >= images.length) {
      return { ok: false, message: "当前图片无法继续移动，请刷新页面后重试。" };
    }

    await prisma.$transaction([
      prisma.productImage.update({
        where: { id: images[currentIndex].id },
        data: { sortOrder: images[targetIndex].sortOrder }
      }),
      prisma.productImage.update({
        where: { id: images[targetIndex].id },
        data: { sortOrder: images[currentIndex].sortOrder }
      })
    ]);

    await writeAuditLog({
      action: "sort_product_images",
      entityType: "product",
      entityId: productId,
      entityLabel: imageId,
      after: { direction }
    });
  } catch (error) {
    return productMediaActionError(error);
  }

  revalidatePath("/admin/products");
  revalidatePath(`/admin/products/${productId}/edit`);
  revalidatePath("/products");
  return { ok: true, message: "图片排序已保存。" };
}
