import { unstable_noStore as noStore } from "next/cache";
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
>(translations: T[]) {
  return (
    translations.find((item) => item.locale === "en") ??
    translations.find((item) => item.locale === "zh") ??
    translations[0]
  );
}

export function formatPrice(cents: bigint | number, currency: string) {
  const amount = Number(cents) / 100;

  return new Intl.NumberFormat("en", {
    style: "currency",
    currency
  }).format(amount);
}

export async function getActiveProducts(limit = 50) {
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
      const translation = readTranslation(product.translations);
      const categoryTranslation = product.category
        ? readTranslation(product.category.translations)
        : null;

      return {
        id: product.id,
        slug: product.slug,
        title: translation?.name ?? product.slug,
        shortDescription: stripHtml(translation?.shortDescription ?? ""),
        description: translation?.description ?? "",
        type: product.type,
        price: formatPrice(product.basePriceCents, product.currency),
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

export async function getActiveCategories() {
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
    const translation = readTranslation(category.translations);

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
  page,
  perPage
}: {
  categorySlug?: string;
  query?: string;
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
                        name: {
                          contains: searchQuery
                        }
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
      const translation = readTranslation(product.translations);
      const categoryTranslation = product.category
        ? readTranslation(product.category.translations)
        : null;

      return {
        id: product.id,
        slug: product.slug,
        title: translation?.name ?? product.slug,
        shortDescription: stripHtml(translation?.shortDescription ?? ""),
        type: product.type,
        price: formatPrice(product.basePriceCents, product.currency),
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
  const products = sortedProducts.slice((page - 1) * perPage, page * perPage);

  return {
    products,
    total: sortedProducts.length,
    totalPages: Math.max(1, Math.ceil(sortedProducts.length / perPage)),
    categoryFound: !categorySlug || Boolean(category)
  };
}

export async function getActiveProductBySlug(slug: string) {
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

  const translation = readTranslation(product.translations);
  const categoryTranslation = product.category
    ? readTranslation(product.category.translations)
    : null;

  return {
    id: product.id,
    slug: product.slug,
    title: translation?.name ?? product.slug,
    shortDescription: translation?.shortDescription ?? "",
    description: translation?.description ?? "",
    type: product.type,
    price: formatPrice(product.basePriceCents, product.currency),
    categoryName: categoryTranslation?.name ?? "",
    categorySlug: product.category?.slug ?? "",
    imageUrl: product.images[0]?.url ?? "",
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
