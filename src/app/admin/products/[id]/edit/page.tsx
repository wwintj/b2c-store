import { notFound } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";
import { AdminShell } from "@/components/admin-shell";
import { ProductForm, type ProductFormValue } from "@/components/admin/product-form";
import type { Locale } from "@/i18n/routing";
import { prisma } from "@/lib/prisma";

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
  }>;
};

function readObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function readTranslation<T extends { locale: string; name: string; shortDescription?: string | null; description?: string | null }>(items: T[]) {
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

export default async function EditProductPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  noStore();

  const { id } = await params;
  const [product, categories] = await Promise.all([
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
    })
  ]);

  if (!product) {
    notFound();
  }

  const translation = readTranslation(product.translations);
  const metadata = readMetadata(product.metadata);
  const formValue: ProductFormValue = {
    id: product.id,
    title: translation?.name ?? "",
    slug: product.slug,
    productType: product.type,
    categoryId: product.categoryId ?? "",
    basePrice: centsToAmount(product.basePriceCents),
    currency: product.currency,
    shortDescription: translation?.shortDescription ?? "",
    description: translation?.description ?? "",
    status: product.status,
    imageUrl: product.images[0]?.url ?? "",
    sortOrder: metadata.sortOrder ?? 0,
    stockQuantity: product.stockQuantity,
    trackInventory: product.trackInventory,
    allowBackorder: product.allowBackorder,
    lowStockThreshold: product.lowStockThreshold,
    seoTitle: metadata.seo?.title ?? "",
    seoDescription: metadata.seo?.description ?? "",
    seoFocusKeyword: metadata.seo?.focusKeyword ?? "",
    seoTags: metadata.seo?.tags?.join(", ") ?? "",
    images: product.images.map((image) => ({
      id: image.id,
      url: image.url,
      alt: image.alt,
      fileName:
        readString(readObject(image.metadata).originalFileName) ||
        readString(readObject(image.metadata).displayName)
    })),
    media: metadata.media ?? []
  };
  formValue.translations = product.translations.reduce<ProductFormValue["translations"]>((accumulator, item) => {
    accumulator = accumulator ?? {};
    accumulator[item.locale as Locale] = {
      name: item.name,
      shortDescription: item.shortDescription,
      description: item.description
    };
    return accumulator;
  }, {});

  return (
    <AdminShell title="編輯產品" description="編輯產品基礎資訊、SEO 設定和媒體檔案。">
      <ProductForm
        product={formValue}
        categories={categories.map((category) => ({
          id: category.id,
          slug: category.slug,
          name: readTranslation(category.translations)?.name ?? category.slug
        }))}
      />
    </AdminShell>
  );
}
