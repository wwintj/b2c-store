import type { Locale } from "@/i18n/routing";
import {
  defaultProductDetailSections,
  type ProductDetailSections
} from "@/lib/product-detail-sections";
import type {
  ProductPublishChecklistContactReadiness,
  ProductPublishChecklistImage,
  ProductPublishChecklistInput,
  ProductPublishChecklistMedia
} from "@/lib/product-publish-checklist";

export const productPublishFormLocales: Locale[] = ["zh", "en", "es", "fr", "ru", "ar"];
export const PRODUCT_FORM_VALUES_CHANGED_EVENT = "product-form-values-changed";

export type ProductPublishFormInitialProduct = {
  isDeleted?: boolean;
  status?: string;
  productType?: string;
  title?: string;
  slug?: string;
  categoryId?: string;
  shortDescription?: string;
  description?: string;
  seoTitle?: string;
  seoDescription?: string;
  seoFocusKeyword?: string;
  seoTags?: string;
  basePrice?: string;
  currency?: string;
  trackInventory?: boolean;
  stockQuantity?: number;
  allowBackorder?: boolean;
  imageUrl?: string;
  translations?: Partial<Record<Locale, {
    name?: string | null;
    shortDescription?: string | null;
    description?: string | null;
    slug?: string | null;
    seoTitle?: string | null;
    metaDescription?: string | null;
    focusKeyword?: string | null;
    seoTags?: string | null;
  }>>;
};

export type ProductPublishFormInputOptions = {
  productId?: string;
  initialProduct: ProductPublishFormInitialProduct;
  images: ProductPublishChecklistImage[];
  media: ProductPublishChecklistMedia[];
  initialDetailSections: ProductDetailSections;
  cartEnabled: boolean;
  enabledCurrencies: string[];
  enabledLocales: Locale[];
  defaultLocale: Locale;
  contactReadiness: ProductPublishChecklistContactReadiness;
};

function readString(formData: FormData, name: string, fallback = "") {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : fallback;
}

function readBoolean(formData: FormData, name: string, fallback = false) {
  return formData.has(name) ? true : fallback;
}

function readNumber(formData: FormData, name: string, fallback = 0) {
  const value = Number(readString(formData, name));
  return Number.isFinite(value) ? value : fallback;
}

function parseDetailSections(formData: FormData): ProductDetailSections {
  return {
    highlights: Array.from({ length: 8 }, (_, index) => ({
      enabled: readBoolean(formData, `highlight_${index}_enabled`),
      text: readString(formData, `highlight_${index}_text`)
    })).filter((item) => item.text),
    specifications: Array.from({ length: 20 }, (_, index) => ({
      enabled: readBoolean(formData, `specification_${index}_enabled`),
      name: readString(formData, `specification_${index}_name`),
      value: readString(formData, `specification_${index}_value`)
    })).filter((item) => item.name || item.value),
    applications: Array.from({ length: 8 }, (_, index) => ({
      enabled: readBoolean(formData, `application_${index}_enabled`),
      text: readString(formData, `application_${index}_text`)
    })).filter((item) => item.text),
    faqs: Array.from({ length: 10 }, (_, index) => ({
      enabled: readBoolean(formData, `faq_${index}_enabled`),
      question: readString(formData, `faq_${index}_question`),
      answer: readString(formData, `faq_${index}_answer`)
    })).filter((item) => item.question || item.answer),
    inquiry: {
      enabled: readBoolean(formData, "inquiryEnabled", defaultProductDetailSections.inquiry.enabled),
      title: readString(formData, "inquiryTitle", defaultProductDetailSections.inquiry.title),
      description: readString(formData, "inquiryDescription", defaultProductDetailSections.inquiry.description),
      buttonText: readString(formData, "inquiryButtonText", defaultProductDetailSections.inquiry.buttonText),
      buttonLink: readString(formData, "inquiryButtonLink", defaultProductDetailSections.inquiry.buttonLink),
      showWhatsAppButton: readBoolean(formData, "inquiryShowWhatsAppButton", defaultProductDetailSections.inquiry.showWhatsAppButton),
      showContactButton: readBoolean(formData, "inquiryShowContactButton", defaultProductDetailSections.inquiry.showContactButton)
    }
  };
}

function initialTranslations(initialProduct: ProductPublishFormInitialProduct) {
  return Object.fromEntries(productPublishFormLocales.map((locale) => {
    const translation = initialProduct.translations?.[locale];
    if (locale === "en") {
      return [locale, {
        name: initialProduct.title ?? "",
        shortDescription: initialProduct.shortDescription ?? "",
        description: initialProduct.description ?? "",
        slug: translation?.slug ?? initialProduct.slug ?? "",
        seoTitle: translation?.seoTitle ?? initialProduct.seoTitle ?? "",
        metaDescription: translation?.metaDescription ?? initialProduct.seoDescription ?? "",
        focusKeyword: translation?.focusKeyword ?? initialProduct.seoFocusKeyword ?? "",
        seoTags: translation?.seoTags ?? initialProduct.seoTags ?? ""
      }];
    }

    return [locale, {
      name: translation?.name ?? "",
      shortDescription: translation?.shortDescription ?? "",
      description: translation?.description ?? "",
      slug: translation?.slug ?? "",
      seoTitle: translation?.seoTitle ?? "",
      metaDescription: translation?.metaDescription ?? "",
      focusKeyword: translation?.focusKeyword ?? "",
      seoTags: translation?.seoTags ?? ""
    }];
  })) as ProductPublishChecklistInput["translations"];
}

export function buildInitialProductPublishChecklistInput(options: ProductPublishFormInputOptions): ProductPublishChecklistInput {
  return {
    productId: options.productId,
    isDeleted: options.initialProduct.isDeleted ?? false,
    status: options.initialProduct.status ?? "DRAFT",
    productType: options.initialProduct.productType ?? "PHYSICAL",
    title: options.initialProduct.title ?? "",
    slug: options.initialProduct.slug ?? "",
    categoryId: options.initialProduct.categoryId ?? "",
    shortDescription: options.initialProduct.shortDescription ?? "",
    description: options.initialProduct.description ?? "",
    seoTitle: options.initialProduct.seoTitle ?? "",
    seoDescription: options.initialProduct.seoDescription ?? "",
    seoFocusKeyword: options.initialProduct.seoFocusKeyword ?? "",
    seoTags: options.initialProduct.seoTags ?? "",
    basePrice: options.initialProduct.basePrice ?? "0.00",
    currency: options.initialProduct.currency ?? options.enabledCurrencies[0] ?? "USD",
    enabledCurrencies: options.enabledCurrencies,
    trackInventory: options.initialProduct.trackInventory ?? true,
    stockQuantity: options.initialProduct.stockQuantity ?? 0,
    allowBackorder: options.initialProduct.allowBackorder ?? false,
    imageUrl: options.initialProduct.imageUrl ?? "",
    images: options.images,
    media: options.media,
    translations: initialTranslations(options.initialProduct),
    detailSections: options.initialDetailSections,
    enabledLocales: options.enabledLocales,
    defaultLocale: options.defaultLocale,
    cartEnabled: options.cartEnabled,
    contactReadiness: options.contactReadiness
  };
}

export function buildProductPublishChecklistInputFromForm(
  options: ProductPublishFormInputOptions,
  formData: FormData
): ProductPublishChecklistInput {
  const selectedAttachmentMediaId = readString(formData, "selectedAttachmentMediaId");
  const selectedVideoMediaId = readString(formData, "selectedVideoMediaId");
  const selectedImageMediaId = readString(formData, "selectedImageMediaId");
  const media = [
    ...options.media,
    selectedAttachmentMediaId ? { id: selectedAttachmentMediaId, kind: "attachment" as const } : null,
    selectedVideoMediaId ? { id: selectedVideoMediaId, kind: "video" as const } : null
  ].filter((item): item is ProductPublishChecklistMedia => Boolean(item));
  const imageUrl = readString(formData, "imageUrl", options.initialProduct.imageUrl ?? "");
  const images = selectedImageMediaId && imageUrl
    ? [...options.images, { id: selectedImageMediaId, url: imageUrl, alt: "" }]
    : options.images;

  return {
    productId: options.productId,
    isDeleted: options.initialProduct.isDeleted ?? false,
    status: readString(formData, "status", options.initialProduct.status ?? "DRAFT"),
    productType: readString(formData, "productType", options.initialProduct.productType ?? "PHYSICAL"),
    title: readString(formData, "title", options.initialProduct.title ?? ""),
    slug: readString(formData, "translation_en_slug", options.initialProduct.slug ?? ""),
    categoryId: readString(formData, "categoryId", options.initialProduct.categoryId ?? ""),
    shortDescription: readString(formData, "shortDescription", options.initialProduct.shortDescription ?? ""),
    description: readString(formData, "description", options.initialProduct.description ?? ""),
    seoTitle: readString(formData, "translation_en_seoTitle", options.initialProduct.seoTitle ?? ""),
    seoDescription: readString(formData, "translation_en_metaDescription", options.initialProduct.seoDescription ?? ""),
    seoFocusKeyword: readString(formData, "translation_en_focusKeyword", options.initialProduct.seoFocusKeyword ?? ""),
    seoTags: readString(formData, "translation_en_seoTags", options.initialProduct.seoTags ?? ""),
    basePrice: readString(formData, "priceEntryAmount", readString(formData, "basePrice", options.initialProduct.basePrice ?? "0.00")),
    currency: readString(formData, "priceEntryCurrency", options.initialProduct.currency ?? options.enabledCurrencies[0] ?? "USD"),
    enabledCurrencies: options.enabledCurrencies,
    trackInventory: readBoolean(formData, "trackInventory"),
    stockQuantity: readNumber(formData, "stockQuantity", options.initialProduct.stockQuantity ?? 0),
    allowBackorder: readBoolean(formData, "allowBackorder"),
    imageUrl,
    images,
    media,
    translations: Object.fromEntries(productPublishFormLocales.map((locale) => {
      if (locale === "en") {
        return [locale, {
          name: readString(formData, "title"),
          shortDescription: readString(formData, "shortDescription"),
          description: readString(formData, "description"),
          slug: readString(formData, "translation_en_slug"),
          seoTitle: readString(formData, "translation_en_seoTitle"),
          metaDescription: readString(formData, "translation_en_metaDescription"),
          focusKeyword: readString(formData, "translation_en_focusKeyword"),
          seoTags: readString(formData, "translation_en_seoTags")
        }];
      }

      const prefix = `translation_${locale}_`;
      return [locale, {
        name: readString(formData, `${prefix}name`),
        shortDescription: readString(formData, `${prefix}shortDescription`),
        description: readString(formData, `${prefix}description`),
        slug: readString(formData, `${prefix}slug`),
        seoTitle: readString(formData, `${prefix}seoTitle`),
        metaDescription: readString(formData, `${prefix}metaDescription`),
        focusKeyword: readString(formData, `${prefix}focusKeyword`),
        seoTags: readString(formData, `${prefix}seoTags`)
      }];
    })) as ProductPublishChecklistInput["translations"],
    detailSections: parseDetailSections(formData),
    enabledLocales: options.enabledLocales,
    defaultLocale: options.defaultLocale,
    cartEnabled: options.cartEnabled,
    contactReadiness: options.contactReadiness
  };
}
