import { unstable_noStore as noStore } from "next/cache";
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
        shortDescription: translation?.shortDescription ?? "",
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
    imageUrl: product.images[0]?.url ?? "",
    images: product.images,
    currency: product.currency,
    basePriceCents: product.basePriceCents
  };
}
