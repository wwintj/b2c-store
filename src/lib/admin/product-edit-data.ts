import type { Locale } from "@/i18n/routing";
import { readPriceOverrides } from "@/lib/currency";
import type { ProductFormValue } from "@/components/admin/product-form";
import type { ProductPublishChecklistContactReadiness } from "@/lib/product-publish-checklist";
import type { ProductPublishFormInputOptions } from "@/lib/admin/product-publish-form-input";
import { normalizeProductDetailSections, type ProductDetailSections } from "@/lib/product-detail-sections";
import { prisma } from "@/lib/prisma";
import type { ContactSettings } from "@/lib/settings/contact-settings";
import { getCartSettings } from "@/lib/settings/cart-settings";
import { getContactSettings } from "@/lib/settings/contact-settings";
import { getCurrencySettings } from "@/lib/settings/currency-settings";
import { getSiteLanguageSettings } from "@/lib/settings/site-language-settings";
import { productSeoTagsText } from "@/lib/product-localized-seo";
import { getLibraryMediaAssets } from "@/lib/admin/media-assets";
import { readMediaLocalizedSeo } from "@/lib/media-localized-seo";

type ProductMetadata = {
  sortOrder?: number;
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
    url: string;
    source?: "mediaLibrary";
    contentType?: string;
  }>;
  detailSections?: ProductDetailSections;
};

function readObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export function readProductAdminTranslation<
  T extends { locale: string; name: string; shortDescription?: string | null; description?: string | null }
>(items: T[]) {
  return items.find((item) => item.locale === "en") ?? items[0];
}

function readMetadata(value: unknown): ProductMetadata {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  return value as ProductMetadata;
}

function centsToAmount(cents: bigint) {
  return (Number(cents) / 100).toFixed(2);
}

export function buildProductContactReadiness(settings: ContactSettings): ProductPublishChecklistContactReadiness {
  const hasContactEmail = Boolean(settings.contactEmail.trim());
  const hasPhone = Boolean(settings.phone.trim() || settings.phoneNumber.trim());
  const hasWhatsapp = Boolean(settings.whatsapp.trim() || settings.whatsappNumber.trim());
  const hasWechat = Boolean(settings.wechat.trim() || settings.wechatId.trim() || settings.wechatQrUrl.trim());

  return {
    formEnabled: settings.formEnabled,
    hasContactEmail,
    hasPhone,
    hasWhatsapp,
    hasWechat,
    hasAnyContactEntry: settings.formEnabled || hasContactEmail || hasPhone || hasWhatsapp || hasWechat
  };
}

export async function getProductEditData(id: string) {
  const [product, activeCategories, currencySettings, cartSettings, contactSettings, siteLanguageSettings, libraryAssets] = await Promise.all([
    prisma.product.findUnique({
      where: {
        id
      },
      include: {
        translations: true,
        images: {
          orderBy: {
            sortOrder: "asc"
          }
        }
      }
    }),
    prisma.category.findMany({
      where: {
        isActive: true
      },
      include: {
        translations: true
      },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }]
    }),
    getCurrencySettings(),
    getCartSettings(),
    getContactSettings(),
    getSiteLanguageSettings(),
    getLibraryMediaAssets()
  ]);

  if (!product) {
    return null;
  }

  const currentInactiveCategory =
    product.categoryId && !activeCategories.some((category) => category.id === product.categoryId)
      ? await prisma.category.findUnique({
          where: { id: product.categoryId },
          include: { translations: true }
        })
      : null;
  const categories = currentInactiveCategory
    ? [...activeCategories, currentInactiveCategory]
    : activeCategories;

  const translation = readProductAdminTranslation(product.translations);
  const englishTranslation = product.translations.find((item) => item.locale === "en");
  const metadata = readMetadata(product.metadata);
  const englishSeo = {
    title: englishTranslation?.seoTitle || metadata.seo?.title || "",
    description: englishTranslation?.metaDescription || metadata.seo?.description || "",
    focusKeyword: englishTranslation?.focusKeyword || metadata.seo?.focusKeyword || "",
    tags: englishTranslation?.seoTags ? productSeoTagsText(englishTranslation.seoTags) : metadata.seo?.tags?.join(", ") ?? ""
  };
  const detailSections = normalizeProductDetailSections(metadata.detailSections);
  const formValue: ProductFormValue = {
    id: product.id,
    isDeleted: Boolean(product.deletedAt),
    title: translation?.name ?? "",
    slug: product.slug,
    productType: product.type,
    categoryId: product.categoryId ?? "",
    basePrice: centsToAmount(product.basePriceCents),
    currency: product.currency,
    priceOverrides: readPriceOverrides(product.metadata),
    shortDescription: translation?.shortDescription ?? "",
    description: translation?.description ?? "",
    status: product.status,
    imageUrl: product.images[0]?.url ?? "",
    sortOrder: metadata.sortOrder ?? 0,
    stockQuantity: product.stockQuantity,
    trackInventory: product.trackInventory,
    allowBackorder: product.allowBackorder,
    lowStockThreshold: product.lowStockThreshold,
    isPinned: product.isPinned,
    seoTitle: englishSeo.title,
    seoDescription: englishSeo.description,
    seoFocusKeyword: englishSeo.focusKeyword,
    seoTags: englishSeo.tags,
    detailSections,
    images: product.images.map((image) => {
      const imageMetadata = readObject(image.metadata);
      const libraryMediaId = readString(imageMetadata.libraryMediaId);
      const libraryAsset = libraryMediaId ? libraryAssets.find((asset) => asset.id === libraryMediaId) : undefined;
      return {
      id: image.id,
      url: image.url,
      alt: image.alt,
      isPrimary: image.isPrimary,
      sortOrder: image.sortOrder,
      fileName:
        readString(imageMetadata.originalFileName) ||
        readString(imageMetadata.displayName),
      title: readString(imageMetadata.title),
      caption: readString(imageMetadata.caption),
      description: readString(imageMetadata.description),
      recommendedFileName: readString(imageMetadata.recommendedFileName),
      imageOptimization: imageMetadata.imageOptimization,
      localizedSeo: readMediaLocalizedSeo(imageMetadata),
      libraryLocalizedSeo: libraryAsset?.localizedSeo ?? {},
      libraryMediaId: libraryMediaId || undefined,
      source: imageMetadata.source === "mediaLibrary" ? "mediaLibrary" : undefined
    };
    }),
    media: metadata.media ?? []
  };
  formValue.translations = product.translations.reduce<ProductFormValue["translations"]>((accumulator, item) => {
    accumulator = accumulator ?? {};
    accumulator[item.locale as Locale] = {
      name: item.name,
      shortDescription: item.shortDescription,
      description: item.description,
      slug: item.slug,
      seoTitle: item.seoTitle || (item.locale === "en" ? englishSeo.title : ""),
      metaDescription: item.metaDescription || (item.locale === "en" ? englishSeo.description : ""),
      focusKeyword: item.focusKeyword || (item.locale === "en" ? englishSeo.focusKeyword : ""),
      seoTags: item.seoTags ? productSeoTagsText(item.seoTags) : item.locale === "en" ? englishSeo.tags : ""
    };
    return accumulator;
  }, {});

  const contactReadiness = buildProductContactReadiness(contactSettings);
  const publishInputOptions: ProductPublishFormInputOptions = {
    productId: product.id,
    initialProduct: {
      isDeleted: formValue.isDeleted,
      status: product.status,
      productType: product.type,
      title: formValue.title,
      slug: product.slug,
      categoryId: product.categoryId ?? "",
      shortDescription: formValue.shortDescription,
      description: formValue.description,
      seoTitle: formValue.seoTitle,
      seoDescription: formValue.seoDescription,
      seoFocusKeyword: formValue.seoFocusKeyword,
      seoTags: formValue.seoTags,
      basePrice: formValue.basePrice,
      currency: formValue.currency,
      trackInventory: product.trackInventory,
      stockQuantity: product.stockQuantity,
      allowBackorder: product.allowBackorder,
      imageUrl: formValue.imageUrl,
      translations: formValue.translations
    },
    images: formValue.images ?? [],
    media: formValue.media ?? [],
    initialDetailSections: detailSections,
    cartEnabled: cartSettings.enabled,
    enabledCurrencies: currencySettings.enabledCurrencies,
    enabledLocales: siteLanguageSettings.enabledLocales,
    defaultLocale: siteLanguageSettings.defaultLocale,
    contactReadiness
  };

  return {
    product,
    formValue,
    categories,
    currencySettings,
    cartSettings,
    siteLanguageSettings,
    contactReadiness,
    publishInputOptions
  };
}
