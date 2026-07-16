import { unstable_noStore as noStore } from "next/cache";
import type { Locale } from "@/i18n/routing";
import { getAvailableStock, getInventoryStatus } from "@/lib/inventory";
import { stripHtml } from "@/lib/html-sanitize";
import { prisma } from "@/lib/prisma";
import { getOptimizedImageSrcSet, getOptimizedImageUrl, readImageOptimization } from "@/lib/media-image-variants";
import { normalizeProductDetailSections } from "@/lib/product-detail-sections";
import { formatMoneyFromMinor, getProductPriceForCurrency } from "@/lib/currency";
import { getCategorySeoEntry } from "@/lib/category-seo";
import { getCurrencySettings, getCurrentCurrency } from "@/lib/settings/currency-settings";

type JsonObject = Record<string, unknown>;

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
  name: string;
  description: string;
  seoTitle: string;
  seoDescription: string;
};

function mapSelectedCategoryInfo(
  category: {
    id: string;
    slug: string;
    translations: Array<{
      locale: string;
      name: string;
      description: string | null;
    }>;
    metadata?: unknown;
  },
  locale: Locale
): SelectedCategoryInfo {
  const translation = readTranslation(category.translations, locale);
  const seo = getCategorySeoEntry(category.metadata, locale);

  return {
    id: category.id,
    slug: category.slug,
    name: translation?.name ?? category.slug,
    description: translation?.description ?? "",
    seoTitle: seo.title ?? "",
    seoDescription: seo.description ?? ""
  };
}

export function formatPrice(cents: bigint | number, currency: string, locale: Locale = "zh") {
  const amount = Number(cents) / 100;

  return new Intl.NumberFormat(intlLocaleFor(locale), {
    style: "currency",
    currency
  }).format(amount);
}

export async function getActiveCategoryBySlug(slug: string, locale: Locale = "zh") {
  noStore();

  const category = await prisma.category.findFirst({
    where: {
      slug,
      isActive: true
    },
    include: {
      translations: true
    }
  });

  return category ? mapSelectedCategoryInfo(category, locale) : null;
}

export async function getActiveProducts(limit = 50, locale: Locale = "zh") {
  noStore();

  const currencySettings = await getCurrencySettings();
  const selectedCurrency = await getCurrentCurrency(currencySettings);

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

      return {
        id: product.id,
        slug: product.slug,
        title: translation?.name ?? product.slug,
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
      slug: category.slug,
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
      slug: category.slug,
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
  const selectedCurrency = await getCurrentCurrency(currencySettings);

  const category = categorySlug
    ? await prisma.category.findFirst({
        where: {
          slug: categorySlug,
          isActive: true
        },
        include: {
          translations: true
        }
      })
    : null;
  const selectedCategoryInfo = category ? mapSelectedCategoryInfo(category, locale) : null;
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
    ...(categorySlug ? { categoryId: category?.id ?? "__missing__" } : {}),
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

      return {
        id: product.id,
        slug: product.slug,
        title: translation?.name ?? product.slug,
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
    categoryFound: !categorySlug || Boolean(category),
    category: selectedCategoryInfo
  };
}

export async function getActiveProductBySlug(slug: string, locale: Locale = "zh") {
  noStore();

  const currencySettings = await getCurrencySettings();
  const selectedCurrency = await getCurrentCurrency(currencySettings);

  const product = await prisma.product.findFirst({
    where: {
      slug,
      status: "ACTIVE",
      deletedAt: null
    },
    include: {
      translations: true,
      images: {
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }]
      },
      category: {
        include: {
          translations: true
        }
      }
    }
  });

  if (!product) {
    return null;
  }

  const translation = readTranslation(product.translations, locale);
  const categoryTranslation = product.category
    ? readTranslation(product.category.translations, locale)
    : null;
  const priceResult = getProductPriceForCurrency({ basePriceCents: product.basePriceCents, metadata: product.metadata, currency: selectedCurrency, rates: currencySettings.rates });
  const metadata = product.metadata as { detailSections?: unknown; media?: unknown[]; seo?: unknown } | null;

  return {
    id: product.id,
    slug: product.slug,
    title: translation?.name ?? product.slug,
    shortDescription: translation?.shortDescription ?? "",
    description: translation?.description ?? "",
    type: product.type,
    price: formatMoneyFromMinor(priceResult.amountMinor, priceResult.currency, locale),
    categoryName: categoryTranslation?.name ?? "",
    categoryId: product.categoryId,
    categorySlug: product.category?.slug ?? "",
    imageUrl: product.images[0] ? getOptimizedImageUrl(product.images[0].url, readImageOptimization(product.images[0].metadata), "detail") : "",
    seoTitle: typeof metadata?.seo === "object" && metadata.seo && "title" in metadata.seo ? String((metadata.seo as { title?: unknown }).title ?? "") : "",
    seoDescription: typeof metadata?.seo === "object" && metadata.seo && "description" in metadata.seo ? String((metadata.seo as { description?: unknown }).description ?? "") : "",
    seoOgImage: typeof metadata?.seo === "object" && metadata.seo && "ogImage" in metadata.seo ? String((metadata.seo as { ogImage?: unknown }).ogImage ?? "") : "",
    inventoryStatus: getInventoryStatus({ product }),
    availableStock: getAvailableStock({ product }),
    stockQuantity: product.stockQuantity,
    allowBackorder: product.allowBackorder,
    images: product.images.map((image) => {
      const optimization = readImageOptimization(image.metadata);
      const imageMetadata = image.metadata && typeof image.metadata === "object" && !Array.isArray(image.metadata)
        ? (image.metadata as Record<string, unknown>)
        : {};
      return {
        id: image.id,
        url: getOptimizedImageUrl(image.url, optimization, "detail"),
        thumbnailUrl: getOptimizedImageUrl(image.url, optimization, "thumbnail"),
        originalUrl: image.url,
        srcSet: getOptimizedImageSrcSet(optimization),
        alt: image.alt,
        title: typeof imageMetadata.title === "string" ? imageMetadata.title : "",
        caption: typeof imageMetadata.caption === "string" ? imageMetadata.caption : "",
        description: typeof imageMetadata.description === "string" ? imageMetadata.description : "",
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
}

export async function getRelatedActiveProducts(productId: string, categoryId: string | null, locale: Locale = "zh", limit = 4) {
  const products = await getActiveProducts(100, locale);
  const candidates = products.filter((product) => product.id !== productId);
  const sameCategory = categoryId ? candidates.filter((product) => product.categoryId === categoryId) : [];
  const selectedIds = new Set(sameCategory.map((product) => product.id));
  return [...sameCategory, ...candidates.filter((product) => !selectedIds.has(product.id))].slice(0, Math.min(4, Math.max(1, limit)));
}
