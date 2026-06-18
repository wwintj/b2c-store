import { unstable_noStore as noStore } from "next/cache";
import type { Locale } from "@/i18n/routing";
import { getAvailableStock, getInventoryStatus } from "@/lib/inventory";
import { stripHtml } from "@/lib/html-sanitize";
import { prisma } from "@/lib/prisma";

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

export function formatPrice(cents: bigint | number, currency: string, locale: Locale = "zh") {
  const amount = Number(cents) / 100;

  return new Intl.NumberFormat(intlLocaleFor(locale), {
    style: "currency",
    currency
  }).format(amount);
}

export async function getActiveProducts(limit = 50, locale: Locale = "zh") {
  noStore();

  const products = await prisma.product.findMany({
    where: {
      status: "ACTIVE"
    },
    include: {
      translations: true,
      images: {
        orderBy: {
          sortOrder: "asc"
        },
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
    },
    take: limit
  });

  return products
    .map((product) => {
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
        price: formatPrice(product.basePriceCents, product.currency, locale),
        inventoryStatus: getInventoryStatus({ product }),
        availableStock: getAvailableStock({ product }),
        stockQuantity: product.stockQuantity,
        allowBackorder: product.allowBackorder,
        categoryName: categoryTranslation?.name ?? "",
        imageUrl: product.images[0]?.url ?? "",
        sortOrder: readSortOrder(product.metadata),
        createdAt: product.createdAt
      };
    })
    .sort((left, right) => {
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

  const category = categorySlug
    ? await prisma.category.findFirst({
        where: {
          slug: categorySlug,
          isActive: true
        },
        select: {
          id: true,
          slug: true
        }
      })
    : null;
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
    ...(categorySlug ? { categoryId: category?.id ?? "__missing__" } : {}),
    ...searchFilter
  };
  const rows = await prisma.product.findMany({
    where,
    include: {
      translations: true,
      images: {
        orderBy: {
          sortOrder: "asc"
        },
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
        price: formatPrice(product.basePriceCents, product.currency, locale),
        basePriceCents: product.basePriceCents,
        inventoryStatus: getInventoryStatus({ product }),
        availableStock: getAvailableStock({ product }),
        stockQuantity: product.stockQuantity,
        allowBackorder: product.allowBackorder,
        categoryName: categoryTranslation?.name ?? "",
        imageUrl: product.images[0]?.url ?? "",
        sortOrder: readSortOrder(product.metadata),
        createdAt: product.createdAt
      };
    })
    .sort((left, right) => {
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
    categoryFound: !categorySlug || Boolean(category)
  };
}

export async function getActiveProductBySlug(slug: string, locale: Locale = "zh") {
  noStore();

  const product = await prisma.product.findFirst({
    where: {
      slug,
      status: "ACTIVE"
    },
    include: {
      translations: true,
      images: {
        orderBy: {
          sortOrder: "asc"
        }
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

  return {
    id: product.id,
    slug: product.slug,
    title: translation?.name ?? product.slug,
    shortDescription: translation?.shortDescription ?? "",
    description: translation?.description ?? "",
    type: product.type,
    price: formatPrice(product.basePriceCents, product.currency, locale),
    categoryName: categoryTranslation?.name ?? "",
    categorySlug: product.category?.slug ?? "",
    imageUrl: product.images[0]?.url ?? "",
    inventoryStatus: getInventoryStatus({ product }),
    availableStock: getAvailableStock({ product }),
    stockQuantity: product.stockQuantity,
    allowBackorder: product.allowBackorder,
    images: product.images.map((image) => ({
      id: image.id,
      url: image.url,
      alt: image.alt
    })),
    media: Array.isArray((product.metadata as { media?: unknown[] } | null)?.media)
      ? ((product.metadata as { media: unknown[] }).media as Array<{
          id: string;
          kind: string;
          fileName: string;
          url: string;
        }>)
      : [],
    currency: product.currency,
    basePriceCents: product.basePriceCents
  };
}
