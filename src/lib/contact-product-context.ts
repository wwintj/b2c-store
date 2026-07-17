export type ContactProductContext = {
  source: "product";
  productSlug: string;
  productTitle: string;
};

export type ProductInquiryNotificationContext = {
  isProductInquiry: boolean;
  productTitle?: string;
  productSlug?: string;
  customerMessage: string;
};

const PRODUCT_INQUIRY_PREFIX = "[Product Inquiry]";
const PRODUCT_LINE_PREFIX = "Product:";
const SLUG_LINE_PREFIX = "Slug:";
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

  return {
    source: "product",
    productSlug,
    productTitle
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
    "",
    CUSTOMER_MESSAGE_MARKER,
    cleanMessage
  ].join("\n");
}

export function parseProductInquiryMessage(message: string): {
  context: ContactProductContext | null;
  customerMessage: string;
} {
  const cleanMessage = message.trimStart();

  if (!cleanMessage.startsWith(PRODUCT_INQUIRY_PREFIX)) {
    return {
      context: null,
      customerMessage: message
    };
  }

  const lines = cleanMessage.split(/\r?\n/);
  const productLine = lines.find((line) => line.startsWith(PRODUCT_LINE_PREFIX));
  const slugLine = lines.find((line) => line.startsWith(SLUG_LINE_PREFIX));
  const markerIndex = lines.findIndex((line) => line.trim() === CUSTOMER_MESSAGE_MARKER);
  const productSlug = sanitizeProductContextText(slugLine?.slice(SLUG_LINE_PREFIX.length), 120);
  const productTitle = sanitizeProductContextText(productLine?.slice(PRODUCT_LINE_PREFIX.length), 200) || productSlug;
  const customerMessage = markerIndex >= 0 ? lines.slice(markerIndex + 1).join("\n").trimStart() : message;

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
      productTitle
    },
    customerMessage
  };
}

export function parseProductInquiryNotificationContext(message: string): ProductInquiryNotificationContext {
  const cleanMessage = message.trimStart();

  if (!cleanMessage.startsWith(PRODUCT_INQUIRY_PREFIX)) {
    return {
      isProductInquiry: false,
      customerMessage: message
    };
  }

  const lines = cleanMessage.split(/\r?\n/);
  const productLine = lines.find((line) => line.startsWith(PRODUCT_LINE_PREFIX));
  const slugLine = lines.find((line) => line.startsWith(SLUG_LINE_PREFIX));
  const markerIndex = lines.findIndex((line) => line.trim() === CUSTOMER_MESSAGE_MARKER);
  const productTitle = sanitizeProductContextText(productLine?.slice(PRODUCT_LINE_PREFIX.length), 200);
  const productSlug = sanitizeProductContextText(slugLine?.slice(SLUG_LINE_PREFIX.length), 120);
  const customerMessage = markerIndex >= 0 ? lines.slice(markerIndex + 1).join("\n").trimStart() : message;

  return {
    isProductInquiry: true,
    productTitle: productTitle || undefined,
    productSlug: productSlug || undefined,
    customerMessage
  };
}
