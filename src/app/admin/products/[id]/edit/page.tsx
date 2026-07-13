import { notFound } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";
import { AdminShell } from "@/components/admin-shell";
import { AdminToast } from "@/components/admin/admin-toast";
import { ProductForm, type ProductFormValue } from "@/components/admin/product-form";
import type { Locale } from "@/i18n/routing";
import { prisma } from "@/lib/prisma";
import { normalizeProductDetailSections, type ProductDetailSections } from "@/lib/product-detail-sections";
import { readPriceOverrides } from "@/lib/currency";
import type { ProductPublishChecklistContactReadiness } from "@/lib/product-publish-checklist";
import { getCartSettings } from "@/lib/settings/cart-settings";
import type { ContactSettings } from "@/lib/settings/contact-settings";
import { getContactSettings } from "@/lib/settings/contact-settings";
import { getCurrencySettings } from "@/lib/settings/currency-settings";
import { getSiteLanguageSettings } from "@/lib/settings/site-language-settings";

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

function buildContactReadiness(settings: ContactSettings): ProductPublishChecklistContactReadiness {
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

const savedMessages: Record<string, string> = {
  product_created: "產品已建立。",
  product_saved: "產品已保存。",
  image_uploaded: "產品圖片上傳成功。",
  image_deleted: "產品圖片已刪除。",
  media_deleted: "媒體檔案已刪除。",
  primary_image_saved: "主圖已更新。",
  image_sort_saved: "圖片排序已保存。"
};

const errorMessages: Record<string, string> = {
  missing_required_fields: "請填寫必填欄位。",
  unsupported_file_type: "上傳檔案類型不支援。",
  file_too_large: "上傳檔案超過大小限制。",
  invalid_file_content: "圖片內容驗證失敗。",
  media_not_found: "找不到指定圖片或媒體。",
  invalid_price_entry: "主价格的币种或金额无效。",
  invalid_price_override: "手动覆盖价必须是不小于 0 的有效金额。",
  publish_blocked: "该产品还有阻塞项，已为你打开发布前检查。请先处理后再上架，或在编辑页确认强制上架。"
};

function productErrorMessage(error?: string) {
  if (!error) return undefined;
  if (error.startsWith("missing_exchange_rate_")) {
    const currency = error.replace("missing_exchange_rate_", "");
    return `缺少 ${currency} 汇率，无法反算 USD 基础价格。请先在货币与汇率设置中配置汇率。`;
  }
  return errorMessages[error] ?? "操作失敗，請稍後再試。";
}

export default async function EditProductPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  noStore();

  const [{ id }, statusParams] = await Promise.all([params, searchParams]);
  const [product, categories, currencySettings, cartSettings, contactSettings, siteLanguageSettings] = await Promise.all([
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
    getSiteLanguageSettings()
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
    seoTitle: metadata.seo?.title ?? "",
    seoDescription: metadata.seo?.description ?? "",
    seoFocusKeyword: metadata.seo?.focusKeyword ?? "",
    seoTags: metadata.seo?.tags?.join(", ") ?? "",
    detailSections: normalizeProductDetailSections(metadata.detailSections),
    images: product.images.map((image) => ({
      id: image.id,
      url: image.url,
      alt: image.alt,
      isPrimary: image.isPrimary,
      sortOrder: image.sortOrder,
      fileName:
        readString(readObject(image.metadata).originalFileName) ||
        readString(readObject(image.metadata).displayName),
      title: readString(readObject(image.metadata).title),
      caption: readString(readObject(image.metadata).caption),
      description: readString(readObject(image.metadata).description),
      recommendedFileName: readString(readObject(image.metadata).recommendedFileName),
      imageOptimization: readObject(image.metadata).imageOptimization,
      source: readObject(image.metadata).source === "mediaLibrary" ? "mediaLibrary" : undefined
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
      <AdminToast
        type={statusParams.error ? "error" : "success"}
        message={
          statusParams.error
            ? productErrorMessage(statusParams.error)
            : statusParams.saved
              ? savedMessages[statusParams.saved]
              : undefined
        }
      />
      <ProductForm
        product={formValue}
        enabledCurrencies={currencySettings.enabledCurrencies}
        currencyRates={currencySettings.rates}
        defaultCurrency={currencySettings.defaultCurrency}
        cartEnabled={cartSettings.enabled}
        enabledLocales={siteLanguageSettings.enabledLocales}
        defaultLocale={siteLanguageSettings.defaultLocale}
        contactReadiness={buildContactReadiness(contactSettings)}
        categories={categories.map((category) => ({
          id: category.id,
          slug: category.slug,
          name: readTranslation(category.translations)?.name ?? category.slug
        }))}
      />
    </AdminShell>
  );
}
