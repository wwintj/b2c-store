export type ProductDetailSections = {
  highlights: Array<{ text: string; enabled: boolean }>;
  specifications: Array<{ name: string; value: string; enabled: boolean }>;
  applications: Array<{ text: string; enabled: boolean }>;
  faqs: Array<{ question: string; answer: string; enabled: boolean }>;
  inquiry: {
    enabled: boolean;
    title: string;
    description: string;
    buttonText: string;
    buttonLink: string;
    showWhatsAppButton: boolean;
    showContactButton: boolean;
  };
};

export const defaultProductDetailSections: ProductDetailSections = {
  highlights: [],
  specifications: [],
  applications: [],
  faqs: [],
  inquiry: {
    enabled: true,
    title: "Request a Quote",
    description: "Contact us for pricing, samples, customization, or technical details.",
    buttonText: "Request a Quote",
    buttonLink: "/contact-us",
    showWhatsAppButton: false,
    showContactButton: true
  }
};

function readObject(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function readBoolean(value: unknown, fallback = true) {
  return typeof value === "boolean" ? value : fallback;
}

function normalizeItems<T>(
  value: unknown,
  limit: number,
  mapper: (item: Record<string, unknown>) => T | null
) {
  if (!Array.isArray(value)) return [];

  return value
    .map((item) => mapper(readObject(item)))
    .filter((item): item is T => Boolean(item))
    .slice(0, limit);
}

export function normalizeProductDetailSections(value: unknown): ProductDetailSections {
  const record = readObject(value);
  const inquiry = readObject(record.inquiry);

  return {
    highlights: normalizeItems(record.highlights, 8, (item) => {
      const text = readString(item.text);
      return text ? { text, enabled: readBoolean(item.enabled) } : null;
    }),
    specifications: normalizeItems(record.specifications, 20, (item) => {
      const name = readString(item.name);
      const value = readString(item.value);
      return name && value ? { name, value, enabled: readBoolean(item.enabled) } : null;
    }),
    applications: normalizeItems(record.applications, 8, (item) => {
      const text = readString(item.text);
      return text ? { text, enabled: readBoolean(item.enabled) } : null;
    }),
    faqs: normalizeItems(record.faqs, 10, (item) => {
      const question = readString(item.question);
      const answer = readString(item.answer);
      return question && answer ? { question, answer, enabled: readBoolean(item.enabled) } : null;
    }),
    inquiry: {
      enabled: readBoolean(inquiry.enabled, defaultProductDetailSections.inquiry.enabled),
      title: readString(inquiry.title) || defaultProductDetailSections.inquiry.title,
      description: readString(inquiry.description) || defaultProductDetailSections.inquiry.description,
      buttonText: readString(inquiry.buttonText) || defaultProductDetailSections.inquiry.buttonText,
      buttonLink: readString(inquiry.buttonLink) || defaultProductDetailSections.inquiry.buttonLink,
      showWhatsAppButton: readBoolean(inquiry.showWhatsAppButton, defaultProductDetailSections.inquiry.showWhatsAppButton),
      showContactButton: readBoolean(inquiry.showContactButton, defaultProductDetailSections.inquiry.showContactButton)
    }
  };
}

export function visibleProductDetailSections(sections: ProductDetailSections) {
  return {
    highlights: sections.highlights.filter((item) => item.enabled && item.text),
    specifications: sections.specifications.filter((item) => item.enabled && item.name && item.value),
    applications: sections.applications.filter((item) => item.enabled && item.text),
    faqs: sections.faqs.filter((item) => item.enabled && item.question && item.answer),
    inquiry: sections.inquiry
  };
}
