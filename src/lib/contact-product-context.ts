import { isLocale, type Locale } from "@/i18n/routing";

const localeLabels: Record<Locale, string> = {
  zh: "中文",
  en: "English",
  es: "Español",
  fr: "Français",
  ru: "Русский",
  ar: "العربية"
};

export type ContactSourceContext = {
  sourceLocale?: Locale;
  sourcePath?: string;
};

export type ContactProductContext = {
  source: "product";
  productSlug: string;
  productTitle: string;
} & ContactSourceContext;

export type ProductInquiryNotificationContext = {
  isProductInquiry: boolean;
  productTitle?: string;
  productSlug?: string;
  sourceLocale?: Locale;
  sourceLocaleLabel?: string;
  sourcePath?: string;
  customerMessage: string;
};

const PRODUCT_INQUIRY_PREFIX = "[Product Inquiry]";
const CONTACT_SOURCE_PREFIX = "[Contact Source]";
const PRODUCT_LINE_PREFIX = "Product:";
const SLUG_LINE_PREFIX = "Slug:";
const LOCALE_LINE_PREFIX = "Locale:";
const SOURCE_PATH_LINE_PREFIX = "Source Path:";
const CUSTOMER_MESSAGE_MARKER = "Customer message:";

function firstValue(value: string | string[] | FormDataEntryValue | null | undefined) {
  if (Array.isArray(value)) {
    return value[0] ?? "";
  }

  return typeof value === "string" ? value : String(value ?? "");
}

export function sanitizeProductContextText(value: string | string[] | FormDataEntryValue | null | undefined, maxLength: number) {
  return firstValue(value)
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .trim()
    .slice(0, maxLength);
}

function sanitizeSourceLocale(value: string | string[] | FormDataEntryValue | null | undefined): Locale | undefined {
  const locale = sanitizeProductContextText(value, 16);
  return isLocale(locale) ? locale : undefined;
}

function sanitizeSourcePath(value: string | string[] | FormDataEntryValue | null | undefined) {
  const path = sanitizeProductContextText(value, 300);

  if (!path || !path.startsWith("/") || path.startsWith("//") || /^[a-z][a-z0-9+.-]*:/i.test(path)) {
    return undefined;
  }

  return path;
}

function sourceLocaleLabel(locale: Locale | undefined) {
  return locale ? `${localeLabels[locale]} / ${locale}` : undefined;
}

export function readContactSourceContextFromFormData(
  formData: FormData,
  fallbackLocale?: Locale,
  fallbackPath?: string
): ContactSourceContext {
  return {
    sourceLocale: sanitizeSourceLocale(formData.get("sourceLocale")) || fallbackLocale,
    sourcePath: sanitizeSourcePath(formData.get("sourcePath")) || sanitizeSourcePath(fallbackPath)
  };
}

export function readProductContextFromSearchParams(
  searchParams: Record<string, string | string[] | undefined>
): ContactProductContext | null {
  const source = sanitizeProductContextText(searchParams.source, 40);
  const productSlug = sanitizeProductContextText(searchParams.product, 120);

  if (source !== "product" || !productSlug) {
    return null;
  }

  const productTitle = sanitizeProductContextText(searchParams.title, 200) || productSlug;

  return {
    source: "product",
    productSlug,
    productTitle
  };
}

export function readProductContextFromFormData(formData: FormData): ContactProductContext | null {
  const source = sanitizeProductContextText(formData.get("source"), 40);
  const productSlug = sanitizeProductContextText(formData.get("productSlug"), 120);

  if (source !== "product" || !productSlug) {
    return null;
  }

  const productTitle = sanitizeProductContextText(formData.get("productTitle"), 200) || productSlug;
  const sourceContext = readContactSourceContextFromFormData(formData);

  return {
    source: "product",
    productSlug,
    productTitle,
    ...sourceContext
  };
}

export function buildProductInquiryMessage(message: string, context: ContactProductContext | null) {
  const cleanMessage = message.trim();

  if (!context || cleanMessage.startsWith(PRODUCT_INQUIRY_PREFIX)) {
    return cleanMessage;
  }

  return [
    PRODUCT_INQUIRY_PREFIX,
    `${PRODUCT_LINE_PREFIX} ${context.productTitle}`,
    `${SLUG_LINE_PREFIX} ${context.productSlug}`,
    ...(context.sourceLocale ? [`${LOCALE_LINE_PREFIX} ${context.sourceLocale}`] : []),
    ...(context.sourcePath ? [`${SOURCE_PATH_LINE_PREFIX} ${context.sourcePath}`] : []),
    "",
    CUSTOMER_MESSAGE_MARKER,
    cleanMessage
  ].join("\n");
}

export function buildContactSourceMessage(message: string, context: ContactSourceContext) {
  const cleanMessage = message.trim();

  if (!context.sourceLocale && !context.sourcePath) {
    return cleanMessage;
  }

  if (cleanMessage.startsWith(CONTACT_SOURCE_PREFIX) || cleanMessage.startsWith(PRODUCT_INQUIRY_PREFIX)) {
    return cleanMessage;
  }

  return [
    CONTACT_SOURCE_PREFIX,
    ...(context.sourceLocale ? [`${LOCALE_LINE_PREFIX} ${context.sourceLocale}`] : []),
    ...(context.sourcePath ? [`${SOURCE_PATH_LINE_PREFIX} ${context.sourcePath}`] : []),
    "",
    CUSTOMER_MESSAGE_MARKER,
    cleanMessage
  ].join("\n");
}

function parseStructuredContactMessage(message: string): ProductInquiryNotificationContext {
  const cleanMessage = message.trimStart();
  const isProductInquiry = cleanMessage.startsWith(PRODUCT_INQUIRY_PREFIX);
  const hasContactSource = cleanMessage.startsWith(CONTACT_SOURCE_PREFIX);

  if (!isProductInquiry && !hasContactSource) {
    return {
      isProductInquiry: false,
      customerMessage: message
    };
  }

  const lines = cleanMessage.split(/\r?\n/);
  const productLine = lines.find((line) => line.startsWith(PRODUCT_LINE_PREFIX));
  const slugLine = lines.find((line) => line.startsWith(SLUG_LINE_PREFIX));
  const localeLine = lines.find((line) => line.startsWith(LOCALE_LINE_PREFIX));
  const sourcePathLine = lines.find((line) => line.startsWith(SOURCE_PATH_LINE_PREFIX));
  const markerIndex = lines.findIndex((line) => line.trim() === CUSTOMER_MESSAGE_MARKER);
  const productTitle = sanitizeProductContextText(productLine?.slice(PRODUCT_LINE_PREFIX.length), 200);
  const productSlug = sanitizeProductContextText(slugLine?.slice(SLUG_LINE_PREFIX.length), 120);
  const sourceLocale = sanitizeSourceLocale(localeLine?.slice(LOCALE_LINE_PREFIX.length));
  const sourcePath = sanitizeSourcePath(sourcePathLine?.slice(SOURCE_PATH_LINE_PREFIX.length));
  const customerMessage = markerIndex >= 0 ? lines.slice(markerIndex + 1).join("\n").trimStart() : message;

  return {
    isProductInquiry,
    productTitle: productTitle || undefined,
    productSlug: productSlug || undefined,
    sourceLocale,
    sourceLocaleLabel: sourceLocaleLabel(sourceLocale),
    sourcePath,
    customerMessage
  };
}

export function parseProductInquiryMessage(message: string): {
  context: ContactProductContext | null;
  customerMessage: string;
} {
  const parsed = parseStructuredContactMessage(message);
  const cleanMessage = message.trimStart();

  if (!cleanMessage.startsWith(PRODUCT_INQUIRY_PREFIX)) {
    return {
      context: null,
      customerMessage: parsed.customerMessage
    };
  }

  const productSlug = parsed.productSlug || "";
  const productTitle = parsed.productTitle || productSlug;

  if (!productSlug) {
    return {
      context: null,
      customerMessage: message
    };
  }

  return {
    context: {
      source: "product",
      productSlug,
      productTitle,
      sourceLocale: parsed.sourceLocale,
      sourcePath: parsed.sourcePath
    },
    customerMessage: parsed.customerMessage
  };
}

export function parseProductInquiryNotificationContext(message: string): ProductInquiryNotificationContext {
  return parseStructuredContactMessage(message);
}
