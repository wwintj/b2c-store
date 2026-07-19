import {
  isCurrencyCode,
  parseMoneyToMinor,
  supportedCurrencyCodes,
  type CurrencyCode
} from "@/lib/currency";
import type { Locale } from "@/i18n/routing";
import { productLocalizedSlugError } from "@/lib/product-localized-seo";

export type ProductSaveIntent =
  | "create"
  | "save"
  | "publish"
  | "unpublish"
  | "restore"
  | "archive";

export type ProductStatus = "DRAFT" | "ACTIVE" | "ARCHIVED";
export type ProductStatusIntent = Extract<ProductSaveIntent, "unpublish" | "restore" | "archive">;

export type ProductSaveState = {
  ok: boolean;
  revision: number;
  requestId?: string;
  intent?: ProductSaveIntent;
  message?: string;
  fieldErrors?: Record<string, string>;
  formError?: string;
  productId?: string;
  productStatus?: ProductStatus;
  productTitle?: string;
  localizedSlugs?: Partial<Record<Locale, string>>;
};

export type ProductStatusActionResult = {
  ok: boolean;
  uncertain?: boolean;
  requestId: string;
  intent?: ProductStatusIntent;
  message: string;
  productId?: string;
  productStatus?: ProductStatus;
};

export const initialProductSaveState: ProductSaveState = {
  ok: false,
  revision: 0
};

export const productSaveLocales: Locale[] = ["en", "zh", "es", "fr", "ru", "ar"];

const productTypes = new Set(["PHYSICAL", "DIGITAL", "SERVICE"]);

const errorMessages: Record<string, string> = {
  missing_required_fields: "请填写必填字段。",
  invalid_slug: "Slug 只能使用小写英文字母、数字和单个短横线，且不能以短横线开头或结尾。",
  slug_exists: "此 Slug 已被其他产品使用，请更换。",
  invalid_product_type: "请选择有效的产品类型。",
  invalid_price_entry: "主价格的币种或金额无效，请输入不小于 0 的有效价格。",
  invalid_price_override: "手动覆盖价格必须是不小于 0 的有效金额。",
  invalid_stock_quantity: "库存数量必须是非负整数。",
  invalid_low_stock_threshold: "低库存阈值必须是非负整数。",
  invalid_category: "所选产品分类不存在或已失效，请重新选择。",
  product_not_found: "产品不存在或已被删除。",
  unsupported_file_type: "上传文件类型不受支持。",
  file_too_large: "上传文件超过允许的大小限制。",
  invalid_file_content: "上传文件内容验证失败。",
  invalid_file_name: "上传文件名无效。",
  invalid_file_path: "上传文件路径无效。",
  save_timeout: "保存处理超时，请稍后检查产品是否已保存，再决定是否重试。",
  unknown_error: "保存失败，请稍后重试。"
};

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function isNonNegativeInteger(value: string) {
  return /^\d+$/.test(value);
}

export function productSaveErrorMessage(code: string) {
  if (code.startsWith("missing_exchange_rate_")) {
    const currency = code.replace("missing_exchange_rate_", "");
    return `缺少 ${currency} 汇率，无法换算 USD 基础价格。请先配置有效汇率。`;
  }
  return errorMessages[code] ?? errorMessages.unknown_error;
}

export function productSaveIntent(formData: FormData, hasProductId: boolean): ProductSaveIntent {
  if (!hasProductId) return "create";
  const value = text(formData, "intent");
  return ["save", "publish"].includes(value)
    ? value as ProductSaveIntent
    : "save";
}

export function productStatusIntent(value: unknown): ProductStatusIntent | null {
  return value === "unpublish" || value === "restore" || value === "archive" ? value : null;
}

export function nextProductStatus(
  intent: ProductStatusIntent,
  currentStatus: ProductStatus
): ProductStatus | null {
  if (intent === "unpublish") return currentStatus === "ACTIVE" ? "DRAFT" : null;
  if (intent === "restore") return currentStatus === "ARCHIVED" ? "DRAFT" : null;
  return currentStatus === "ARCHIVED" ? null : "ARCHIVED";
}

export function statusForProductSaveIntent(
  intent: ProductSaveIntent,
  currentStatus: string
): "DRAFT" | "ACTIVE" | "ARCHIVED" {
  if (intent === "publish") return "ACTIVE";
  if (intent === "unpublish" || intent === "restore" || intent === "create") return "DRAFT";
  if (intent === "archive") return "ARCHIVED";
  return currentStatus === "ACTIVE" || currentStatus === "ARCHIVED" ? currentStatus : "DRAFT";
}

export function productSaveSuccessMessage(
  intent: ProductSaveIntent,
  previousStatus: string
) {
  if (intent === "create") return "产品草稿已创建，可以继续完善。";
  if (intent === "publish") return "产品已发布并在前台生效。";
  if (intent === "unpublish") return "产品已下架并转为草稿。";
  if (intent === "restore") return "产品已恢复为草稿。";
  if (intent === "archive") return "产品已封存。";
  return previousStatus === "ACTIVE"
    ? "产品修改已保存，前台内容已更新。"
    : "产品草稿已保存。";
}

export function validateProductSaveForm(
  formData: FormData,
  options: {
    requireProductId: boolean;
    enabledCurrencies: CurrencyCode[];
    rates: Partial<Record<CurrencyCode, number>>;
    validCategoryIds?: Set<string>;
  }
) {
  const fieldErrors: Record<string, string> = {};
  const id = text(formData, "id");
  const title = text(formData, "title");
  const productType = text(formData, "productType");
  const categoryId = text(formData, "categoryId");
  const entryCurrencyInput = text(formData, "priceEntryCurrency").toUpperCase();
  const entryAmount = text(formData, "priceEntryAmount");
  const stockQuantity = text(formData, "stockQuantity");
  const lowStockThreshold = text(formData, "lowStockThreshold");

  if (options.requireProductId && !id) {
    fieldErrors.id = productSaveErrorMessage("product_not_found");
  }
  if (!title) {
    fieldErrors.title = "请填写英文主产品标题。";
  }
  const englishSlug = text(formData, "translation_en_slug");
  const englishSlugError = productLocalizedSlugError(englishSlug);
  if (englishSlugError) fieldErrors.translation_en_slug = englishSlugError;
  for (const locale of productSaveLocales) {
    if (locale === "en") continue;
    const prefix = `translation_${locale}_`;
    const localizedTitle = text(formData, `${prefix}name`);
    const localizedSlug = text(formData, `${prefix}slug`);
    if (!localizedTitle || !localizedSlug) continue;
    const slugError = productLocalizedSlugError(localizedSlug);
    if (slugError) fieldErrors[`${prefix}slug`] = slugError;
  }
  if (!productTypes.has(productType)) {
    fieldErrors.productType = productSaveErrorMessage("invalid_product_type");
  }
  if (categoryId && options.validCategoryIds && !options.validCategoryIds.has(categoryId)) {
    fieldErrors.categoryId = productSaveErrorMessage("invalid_category");
  }

  if (!isCurrencyCode(entryCurrencyInput) || !options.enabledCurrencies.includes(entryCurrencyInput)) {
    fieldErrors.priceEntryCurrency = "所选录入币种当前未启用。";
  } else {
    if (parseMoneyToMinor(entryAmount, entryCurrencyInput) === null) {
      fieldErrors.priceEntryAmount = productSaveErrorMessage("invalid_price_entry");
    }
    const rate = entryCurrencyInput === "USD" ? 1 : options.rates[entryCurrencyInput];
    if (typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0) {
      fieldErrors.priceEntryCurrency = productSaveErrorMessage(`missing_exchange_rate_${entryCurrencyInput}`);
    }
  }

  for (const code of supportedCurrencyCodes) {
    const raw = text(formData, `priceOverride_${code}`);
    if (raw && parseMoneyToMinor(raw, code) === null) {
      fieldErrors[`priceOverride_${code}`] = `${code} ${productSaveErrorMessage("invalid_price_override")}`;
    }
  }

  for (const code of options.enabledCurrencies) {
    if (code === "USD" || code === entryCurrencyInput) continue;
    const override = text(formData, `priceOverride_${code}`);
    const rate = options.rates[code];
    if (!override && (typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0)) {
      fieldErrors[`priceOverride_${code}`] = productSaveErrorMessage(`missing_exchange_rate_${code}`);
    }
  }

  if (!isNonNegativeInteger(stockQuantity)) {
    fieldErrors.stockQuantity = productSaveErrorMessage("invalid_stock_quantity");
  }
  if (!isNonNegativeInteger(lowStockThreshold)) {
    fieldErrors.lowStockThreshold = productSaveErrorMessage("invalid_low_stock_threshold");
  }

  return fieldErrors;
}

export function firstProductSaveErrorField(fieldErrors: Record<string, string>) {
  const order = [
    "id",
    "title",
    "translation_en_slug",
    ...productSaveLocales.filter((locale) => locale !== "en").map((locale) => `translation_${locale}_slug`),
    "productType",
    "categoryId",
    "priceEntryCurrency",
    "priceEntryAmount",
    ...supportedCurrencyCodes.map((code) => `priceOverride_${code}`),
    "stockQuantity",
    "lowStockThreshold"
  ];
  return order.find((field) => fieldErrors[field]) ?? Object.keys(fieldErrors)[0];
}
