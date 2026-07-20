import { unstable_noStore as noStore } from "next/cache";
import { routing, type Locale } from "@/i18n/routing";
import { getAvailableStock, getInventoryStatus } from "@/lib/inventory";
import { stripHtml } from "@/lib/html-sanitize";
import { prisma } from "@/lib/prisma";
import { getOptimizedImageSrcSet, getOptimizedImageUrl, readImageOptimization } from "@/lib/media-image-variants";
import { normalizeProductDetailSections } from "@/lib/product-detail-sections";
import { formatMoneyFromMinor, getProductPriceForCurrency } from "@/lib/currency";
import { getCategorySeoEntry } from "@/lib/category-seo";
import { getCurrencySettings, getCurrentCurrency } from "@/lib/settings/currency-settings";
import { getSiteLanguageSettings } from "@/lib/settings/site-language-settings";
import { getLibraryMediaAssets, type LibraryMediaAsset } from "@/lib/admin/media-assets";
import { readMediaLocalizedSeo, resolveMediaSeoForLocale } from "@/lib/media-localized-seo";
import {
  isProductLocaleIndexable,
  productLocalizedPath,
  readLegacyProductSeo,
  withLegacyProductSeoFallback
} from "@/lib/product-localized-seo";
import {
  categoryLocalizedPath,
  resolveCategoryCanonicalSlug,
  uniqueCategoryIdForSlugMatches
} from "@/lib/category-localized-slug";

type JsonObject = Record<string, unknown>;

function readObject(value: unknown): JsonObject {
  return value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : {};
}

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function resolveCatalogImageSeo(
  image: { alt: string | null; metadata: unknown },
  locale: Locale,
  defaultLocale: Locale,
  productTitle: string,
  libraryById: Map<string, LibraryMediaAsset>
) {
  const metadata = readObject(image.metadata);
  const libraryId = readString(metadata.libraryMediaId);
  const library = libraryId ? libraryById.get(libraryId) : undefined;
  return resolveMediaSeoForLocale({
    locale,
    defaultLocale,
    productLocalizedSeo: readMediaLocalizedSeo(metadata),
    libraryLocalizedSeo: library?.localizedSeo,
    legacyProduct: {
      alt: image.alt || readString(metadata.alt),
      title: readString(metadata.title),
      caption: readString(metadata.caption),
      description: readString(metadata.description)
    },
    legacyLibrary: library,
    productTitle
  });
}

function readSortOrder(metadata: unknown) {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return 0;
  }

  const value = (metadata as JsonObject).sortOrder;
  return Number.isFinite(Number(value)) ? Number(value) : 0;
}

function readTranslation<
  T extends {
    locale: string;
    name?: string;
    shortDescription?: string | null;
    description?: string | null;
    slug?: string;
    seoTitle?: string | null;
    metaDescription?: string | null;
    focusKeyword?: string | null;
    seoTags?: unknown;
  }
>(translations: T[], locale: Locale = "zh") {
  return (
    translations.find((item) => item.locale === locale) ??
    translations.find((item) => item.locale === "en") ??
    translations.find((item) => item.locale === "zh") ??
    translations[0]
  );
}

function intlLocaleFor(locale: Locale = "zh") {
  const localeMap: Record<Locale, string> = {
    zh: "zh-CN",
    en: "en-US",
    es: "es-ES",
    fr: "fr-FR",
    ru: "ru-RU",
    ar: "ar-SA"
  };

  return localeMap[locale];
}

function comparePinnedProducts(
  left: { isPinned: boolean; pinnedSort: number | null; pinnedAt: Date | null },
  right: { isPinned: boolean; pinnedSort: number | null; pinnedAt: Date | null }
) {
  if (left.isPinned !== right.isPinned) {
    return left.isPinned ? -1 : 1;
  }

  if (!left.isPinned || !right.isPinned) {
    return 0;
  }

  const leftPinnedSort = left.pinnedSort ?? Number.MAX_SAFE_INTEGER;
  const rightPinnedSort = right.pinnedSort ?? Number.MAX_SAFE_INTEGER;
  if (leftPinnedSort !== rightPinnedSort) {
    return leftPinnedSort - rightPinnedSort;
  }

  const leftPinnedAt = left.pinnedAt?.getTime() ?? 0;
  const rightPinnedAt = right.pinnedAt?.getTime() ?? 0;
  return rightPinnedAt - leftPinnedAt;
}

export type SelectedCategoryInfo = {
  id: string;
  slug: string;
  legacySlug: string;
  name: string;
  description: string;
  seoTitle: string;
  seoDescription: string;
  localizedPaths: Partial<Record<Locale, string>>;
};

function mapSelectedCategoryInfo(
  category: {
    id: string;
    slug: string;
    translations: Array<{
      locale: string;
      name: string;
      slug: string;
      description: string | null;
    }>;
    metadata?: unknown;
  },
  locale: Locale
): SelectedCategoryInfo {
  const translation = readTranslation(category.translations, locale);
  const canonicalSlug = resolveCategoryCanonicalSlug(category.translations, locale, category.slug);
  const seo = getCategorySeoEntry(category.metadata, locale);
  const localizedPaths = Object.fromEntries(category.translations
    .filter((item) => routing.locales.includes(item.locale as Locale) && item.name.trim() && item.slug.trim())
    .map((item) => [item.locale, categoryLocalizedPath(item.slug)])) as Partial<Record<Locale, string>>;

  return {
    id: category.id,
    slug: canonicalSlug,
    legacySlug: category.slug,
    name: translation?.name ?? category.slug,
    description: translation?.description ?? "",
    seoTitle: seo.title ?? "",
    seoDescription: seo.description ?? "",
    localizedPaths
  };
}

export function formatPrice(cents: bigint | number, currency: string, locale: Locale = "zh") {
  const amount = Number(cents) / 100;

  return new Intl.NumberFormat(intlLocaleFor(locale), {
    style: "currency",
    currency
  }).format(amount);
}

export async function resolveActiveCategoryBySlug(slug: string, locale: Locale = "zh") {
  noStore();

  const include = { translations: true };
  let matchedBy: "localized" | "redirect" | "legacy" | "other-locale" = "localized";
  let category = await prisma.category.findFirst({
    where: { isActive: true, translations: { some: { locale, slug } } },
    include
  });

  if (!category) {
    const redirect = await prisma.categorySlugRedirect.findFirst({
      where: { locale, oldSlug: slug, category: { isActive: true } },
      include: { category: { include } }
    });
    category = redirect?.category ?? null;
    if (category) matchedBy = "redirect";
  }
  if (!category) {
    category = await prisma.category.findFirst({ where: { slug, isActive: true }, include });
    if (category) matchedBy = "legacy";
  }
  if (!category) {
    const candidates = await prisma.category.findMany({
      where: { isActive: true, translations: { some: { slug } } },
      include,
      take: 2
    });
    const uniqueCategoryId = uniqueCategoryIdForSlugMatches(candidates.map((item) => item.id));
    if (uniqueCategoryId) {
      category = candidates.find((item) => item.id === uniqueCategoryId) ?? null;
      matchedBy = "other-locale";
    }
  }
  if (!category) return null;

  const mappedCategory = mapSelectedCategoryInfo(category, locale);
  return {
    category: mappedCategory,
    canonicalSlug: mappedCategory.slug,
    shouldRedirect: slug !== mappedCategory.slug || matchedBy === "redirect" || matchedBy === "other-locale",
    matchedBy,
    hasLocaleTranslation: category.translations.some((item) => item.locale === locale),
    localizedPaths: mappedCategory.localizedPaths
  };
}

export async function getActiveCategoryBySlug(slug: string, locale: Locale = "zh") {
  const resolution = await resolveActiveCategoryBySlug(slug, locale);
  return resolution?.category ?? null;
}

export async function getActiveProducts(limit = 50, locale: Locale = "zh") {
  noStore();

  const currencySettings = await getCurrencySettings();
  const [selectedCurrency, libraryAssets, languageSettings] = await Promise.all([
    getCurrentCurrency(currencySettings),
    getLibraryMediaAssets(),
    getSiteLanguageSettings()
  ]);
  const libraryById = new Map(libraryAssets.map((asset) => [asset.id, asset]));

  const products = await prisma.product.findMany({
    where: {
      status: "ACTIVE",
      deletedAt: null
    },
    include: {
      translations: true,
      images: {
        orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
        take: 1
      },
      category: {
        include: {
          translations: true
        }
      }
    },
    orderBy: [{ isPinned: "desc" }, { pinnedSort: "asc" }, { pinnedAt: "desc" }, { createdAt: "desc" }],
    take: limit
  });

  return products
    .map((product) => {
      const priceResult = getProductPriceForCurrency({ basePriceCents: product.basePriceCents, metadata: product.metadata, currency: selectedCurrency, rates: currencySettings.rates });
      const translation = readTranslation(product.translations, locale);
      const categoryTranslation = product.category
        ? readTranslation(product.category.translations, locale)
        : null;
      const title = translation?.name ?? product.slug;
      const imageSeo = product.images[0]
        ? resolveCatalogImageSeo(product.images[0], locale, languageSettings.defaultLocale, title, libraryById)
        : null;

      return {
        id: product.id,
        slug: translation?.slug || product.slug,
        legacySlug: product.slug,
        title,
        shortDescription: stripHtml(translation?.shortDescription ?? ""),
        description: translation?.description ?? "",
        type: product.type,
        price: formatMoneyFromMinor(priceResult.amountMinor, priceResult.currency, locale),
        inventoryStatus: getInventoryStatus({ product }),
        availableStock: getAvailableStock({ product }),
        stockQuantity: product.stockQuantity,
        allowBackorder: product.allowBackorder,
        categoryName: categoryTranslation?.name ?? "",
        categoryId: product.categoryId,
        imageUrl: product.images[0] ? getOptimizedImageUrl(product.images[0].url, readImageOptimization(product.images[0].metadata), "card") : "",
        imageAlt: imageSeo?.alt || title,
        sortOrder: readSortOrder(product.metadata),
        isPinned: product.isPinned,
        pinnedSort: product.pinnedSort,
        pinnedAt: product.pinnedAt,
        createdAt: product.createdAt
      };
    })
    .sort((left, right) => {
      const pinnedComparison = comparePinnedProducts(left, right);
      if (pinnedComparison !== 0) {
        return pinnedComparison;
      }
      if (left.sortOrder !== right.sortOrder) {
        return left.sortOrder - right.sortOrder;
      }

      return right.createdAt.getTime() - left.createdAt.getTime();
    });
}

export async function getActiveCategories(locale: Locale = "zh") {
  noStore();

  const categories = await prisma.category.findMany({
    where: {
      isActive: true
    },
    include: {
      translations: true
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }]
  });

  return categories.map((category) => {
    const translation = readTranslation(category.translations, locale);

    return {
      id: category.id,
      slug: translation?.slug || category.slug,
      legacySlug: category.slug,
      name: translation?.name ?? category.slug
    };
  });
}

export async function getActiveTopCategories(locale: Locale = "zh", limit = 12) {
  noStore();

  const categories = await prisma.category.findMany({
    where: {
      isActive: true,
      parentId: null
    },
    include: {
      translations: true
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    take: limit
  });

  return categories.map((category) => {
    const translation = readTranslation(category.translations, locale);

    return {
      id: category.id,
      slug: translation?.slug || category.slug,
      legacySlug: category.slug,
      name: translation?.name ?? category.slug
    };
  });
}

export async function getProductList({
  categorySlug,
  query,
  sort,
  locale = "zh",
  page,
  perPage
}: {
  categorySlug?: string;
  query?: string;
  sort?: "newest" | "price_asc" | "price_desc";
  locale?: Locale;
  page: number;
  perPage: number;
}) {
  noStore();

  const currencySettings = await getCurrencySettings();
  const [selectedCurrency, libraryAssets, languageSettings] = await Promise.all([
    getCurrentCurrency(currencySettings),
    getLibraryMediaAssets(),
    getSiteLanguageSettings()
  ]);
  const libraryById = new Map(libraryAssets.map((asset) => [asset.id, asset]));

  const categoryResolution = categorySlug ? await resolveActiveCategoryBySlug(categorySlug, locale) : null;
  const selectedCategoryInfo = categoryResolution?.category ?? null;
  const searchQuery = query?.trim();
  const searchFilter = searchQuery
    ? {
        OR: [
          {
            slug: {
              contains: searchQuery
            }
          },
          {
            translations: {
              some: {
                OR: [
                  {
                    name: {
                      contains: searchQuery
                    }
                  },
                  {
                    shortDescription: {
                      contains: searchQuery
                    }
                  },
                  {
                    description: {
                      contains: searchQuery
                    }
                  }
                ]
              }
            }
          },
          {
            variants: {
              some: {
                sku: {
                  contains: searchQuery
                }
              }
            }
          },
          {
            category: {
              is: {
                OR: [
                  {
                    slug: {
                      contains: searchQuery
                    }
                  },
                  {
                    translations: {
                      some: {
                        OR: [
                          {
                            name: {
                              contains: searchQuery
                            }
                          },
                          {
                            description: {
                              contains: searchQuery
                            }
                          }
                        ]
                      }
                    }
                  }
                ]
              }
            }
          }
        ]
      }
    : {};
  const where = {
    status: "ACTIVE" as const,
    deletedAt: null,
    ...(categorySlug ? { categoryId: selectedCategoryInfo?.id ?? "__missing__" } : {}),
    ...searchFilter
  };
  const rows = await prisma.product.findMany({
    where,
    include: {
      translations: true,
      images: {
        orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
        take: 1
      },
      category: {
        include: {
          translations: true
        }
      }
    },
    orderBy: {
      createdAt: "desc"
    }
  });

  const sortedProducts = rows
    .map((product) => {
      const priceResult = getProductPriceForCurrency({ basePriceCents: product.basePriceCents, metadata: product.metadata, currency: selectedCurrency, rates: currencySettings.rates });
      const translation = readTranslation(product.translations, locale);
      const categoryTranslation = product.category
        ? readTranslation(product.category.translations, locale)
        : null;
      const title = translation?.name ?? product.slug;
      const imageSeo = product.images[0]
        ? resolveCatalogImageSeo(product.images[0], locale, languageSettings.defaultLocale, title, libraryById)
        : null;

      return {
        id: product.id,
        slug: translation?.slug || product.slug,
        legacySlug: product.slug,
        title,
        shortDescription: stripHtml(translation?.shortDescription ?? ""),
        type: product.type,
        price: formatMoneyFromMinor(priceResult.amountMinor, priceResult.currency, locale),
        basePriceCents: priceResult.amountMinor,
        inventoryStatus: getInventoryStatus({ product }),
        availableStock: getAvailableStock({ product }),
        stockQuantity: product.stockQuantity,
        allowBackorder: product.allowBackorder,
        categoryName: categoryTranslation?.name ?? "",
        imageUrl: product.images[0] ? getOptimizedImageUrl(product.images[0].url, readImageOptimization(product.images[0].metadata), "card") : "",
        imageAlt: imageSeo?.alt || title,
        sortOrder: readSortOrder(product.metadata),
        isPinned: product.isPinned,
        pinnedSort: product.pinnedSort,
        pinnedAt: product.pinnedAt,
        createdAt: product.createdAt
      };
    })
    .sort((left, right) => {
      const pinnedComparison = comparePinnedProducts(left, right);
      if (pinnedComparison !== 0) {
        return pinnedComparison;
      }
      if (sort === "newest") {
        return right.createdAt.getTime() - left.createdAt.getTime();
      }
      if (sort === "price_asc") {
        return Number(left.basePriceCents) - Number(right.basePriceCents);
      }
      if (sort === "price_desc") {
        return Number(right.basePriceCents) - Number(left.basePriceCents);
      }
      if (left.sortOrder !== right.sortOrder) {
        return left.sortOrder - right.sortOrder;
      }

      return right.createdAt.getTime() - left.createdAt.getTime();
    });
  const products = sortedProducts.slice((page - 1) * perPage, page * perPage);

  return {
    products,
    total: sortedProducts.length,
    totalPages: Math.max(1, Math.ceil(sortedProducts.length / perPage)),
    categoryFound: !categorySlug || Boolean(selectedCategoryInfo),
    category: selectedCategoryInfo
  };
}

export async function resolveActiveProductBySlug(slug: string, locale: Locale = "zh") {
  noStore();

  const currencySettings = await getCurrencySettings();
  const [selectedCurrency, libraryAssets, languageSettings] = await Promise.all([
    getCurrentCurrency(currencySettings),
    getLibraryMediaAssets(),
    getSiteLanguageSettings()
  ]);
  const libraryById = new Map(libraryAssets.map((asset) => [asset.id, asset]));
  const include = {
    translations: true,
    images: { orderBy: [{ sortOrder: "asc" as const }, { createdAt: "asc" as const }] },
    category: { include: { translations: true } }
  };
  const activeWhere = { status: "ACTIVE" as const, deletedAt: null };
  let matchedBy: "localized" | "redirect" | "legacy" | "other-locale" = "localized";
  let product = await prisma.product.findFirst({
    where: { ...activeWhere, translations: { some: { locale, slug } } },
    include
  });

  if (!product) {
    const redirect = await prisma.productSlugRedirect.findFirst({
      where: { locale, oldSlug: slug, product: activeWhere },
      include: { product: { include } }
    });
    product = redirect?.product ?? null;
    if (product) matchedBy = "redirect";
  }
  if (!product) {
    product = await prisma.product.findFirst({ where: { ...activeWhere, slug }, include });
    if (product) matchedBy = "legacy";
  }
  if (!product) {
    product = await prisma.product.findFirst({
      where: { ...activeWhere, translations: { some: { slug } } },
      include
    });
    if (product) matchedBy = "other-locale";
  }

  if (!product) {
    return null;
  }

  const exactTranslation = product.translations.find((item) => item.locale === locale);
  const englishTranslation = product.translations.find((item) => item.locale === "en");
  const translation = exactTranslation ?? readTranslation(product.translations, locale);
  const categoryTranslation = product.category
    ? readTranslation(product.category.translations, locale)
    : null;
  const priceResult = getProductPriceForCurrency({ basePriceCents: product.basePriceCents, metadata: product.metadata, currency: selectedCurrency, rates: currencySettings.rates });
  const metadata = product.metadata as { detailSections?: unknown; media?: unknown[]; seo?: unknown } | null;
  const legacySeo = readLegacyProductSeo(product.metadata);
  const canonicalSlug = exactTranslation?.slug || product.slug;
  const localizedPaths = Object.fromEntries(product.translations
    .map((item) => withLegacyProductSeoFallback({ ...item, locale: item.locale as Locale }, product.metadata))
    .filter((item) => isProductLocaleIndexable(item))
    .map((item) => [item.locale, productLocalizedPath(item.slug)])) as Partial<Record<Locale, string>>;
  const effectiveExactTranslation = exactTranslation
    ? withLegacyProductSeoFallback({ ...exactTranslation, locale: exactTranslation.locale as Locale }, product.metadata)
    : null;
  const productTitle = translation?.name ?? product.slug;

  const mappedProduct = {
    id: product.id,
    slug: canonicalSlug,
    legacySlug: product.slug,
    title: productTitle,
    shortDescription: translation?.shortDescription ?? "",
    description: translation?.description ?? "",
    type: product.type,
    price: formatMoneyFromMinor(priceResult.amountMinor, priceResult.currency, locale),
    categoryName: categoryTranslation?.name ?? "",
    categoryId: product.categoryId,
    categorySlug: categoryTranslation?.slug || product.category?.slug || "",
    imageUrl: product.images[0] ? getOptimizedImageUrl(product.images[0].url, readImageOptimization(product.images[0].metadata), "detail") : "",
    seoTitle: exactTranslation?.seoTitle || englishTranslation?.seoTitle || legacySeo.seoTitle || "",
    seoDescription: exactTranslation?.metaDescription || englishTranslation?.metaDescription || legacySeo.metaDescription || "",
    seoFocusKeyword: exactTranslation?.focusKeyword || englishTranslation?.focusKeyword || legacySeo.focusKeyword || "",
    seoTags: exactTranslation?.seoTags || englishTranslation?.seoTags || legacySeo.seoTags,
    seoOgImage: typeof metadata?.seo === "object" && metadata.seo && "ogImage" in metadata.seo ? String((metadata.seo as { ogImage?: unknown }).ogImage ?? "") : "",
    inventoryStatus: getInventoryStatus({ product }),
    availableStock: getAvailableStock({ product }),
    stockQuantity: product.stockQuantity,
    allowBackorder: product.allowBackorder,
    images: product.images.map((image) => {
      const optimization = readImageOptimization(image.metadata);
      const seo = resolveCatalogImageSeo(image, locale, languageSettings.defaultLocale, productTitle, libraryById);
      return {
        id: image.id,
        url: getOptimizedImageUrl(image.url, optimization, "detail"),
        thumbnailUrl: getOptimizedImageUrl(image.url, optimization, "thumbnail"),
        originalUrl: image.url,
        srcSet: getOptimizedImageSrcSet(optimization),
        alt: seo.alt,
        title: seo.title,
        caption: seo.caption,
        description: seo.description,
        seoSources: seo.sources,
        usesSeoFallback: seo.usesFallback,
        isPrimary: image.isPrimary
      };
    }),
    detailSections: normalizeProductDetailSections(metadata?.detailSections),
    media: Array.isArray(metadata?.media)
      ? (metadata.media as Array<{
          id: string;
          kind: string;
          fileName: string;
          url: string;
        }>)
      : [],
    currency: priceResult.currency,
    basePriceCents: priceResult.amountMinor,
    priceSource: priceResult.source
  };

  return {
    product: mappedProduct,
    canonicalSlug,
    shouldRedirect: slug !== canonicalSlug || matchedBy === "redirect" || matchedBy === "other-locale",
    matchedBy,
    hasLocaleTranslation: Boolean(exactTranslation),
    indexable: isProductLocaleIndexable(effectiveExactTranslation),
    localizedPaths
  };
}

export async function getActiveProductBySlug(slug: string, locale: Locale = "zh") {
  const resolution = await resolveActiveProductBySlug(slug, locale);
  return resolution?.product ?? null;
}

export async function getRelatedActiveProducts(productId: string, categoryId: string | null, locale: Locale = "zh", limit = 4) {
  const products = await getActiveProducts(100, locale);
  const candidates = products.filter((product) => product.id !== productId);
  const sameCategory = categoryId ? candidates.filter((product) => product.categoryId === categoryId) : [];
  const selectedIds = new Set(sameCategory.map((product) => product.id));
  return [...sameCategory, ...candidates.filter((product) => !selectedIds.has(product.id))].slice(0, Math.min(4, Math.max(1, limit)));
}
