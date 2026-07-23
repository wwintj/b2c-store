import { unstable_noStore as noStore } from "next/cache";
import type { Prisma } from "@prisma/client";
import { routing, type Locale } from "@/i18n/routing";
import { prisma } from "@/lib/prisma";

export type ContactPageLocaleSettings = {
  title: string;
  subtitle: string;
  body: string;
  formTitle: string;
  formDescription: string;
  successMessage: string;
  mapTitle: string;
  mapDescription: string;
  seoTitle: string;
  focusKeyword: string;
  metaDescription: string;
  ogTitle: string;
  ogDescription: string;
  ogImageUrl: string;
};

export type ContactFormFieldSettings = {
  showCompanyName: boolean;
  requireCompanyName: boolean;
  showPhone: boolean;
  requirePhone: boolean;
  showSubject: boolean;
  requireSubject: boolean;
};

export type ContactPageSettings = {
  enabled: boolean;
  defaultLocale: Locale;
  formEnabled: boolean;
  mapEnabled: boolean;
  fields: ContactFormFieldSettings;
  locales: Record<Locale, ContactPageLocaleSettings>;
};

export type FloatingContactSettings = {
  enabled: boolean;
  desktopEnabled: boolean;
  mobileEnabled: boolean;
  position: "left" | "right";
  phoneEnabled: boolean;
  whatsappEnabled: boolean;
  wechatEnabled: boolean;
};

export type ContactSettings = {
  page: ContactPageSettings;
  floating: FloatingContactSettings;
  formEnabled: boolean;
  notificationEnabled: boolean;
  recipientEmail: string;
  companyName: string;
  contactEmail: string;
  phoneCountryCode: string;
  phoneNumber: string;
  phone: string;
  showFloatingPhone: boolean;
  whatsappCountryCode: string;
  whatsappNumber: string;
  whatsappMessage: string;
  whatsapp: string;
  showFloatingWhatsapp: boolean;
  wechatId: string;
  wechatQrUrl: string;
  wechatQrOriginalFileName: string;
  wechatQrStoredFileName: string;
  wechatQrMimeType: string;
  wechatQrSize: number | null;
  wechat: string;
  showFloatingWechat: boolean;
  address: string;
  country: string;
  region: string;
  city: string;
  streetAddress: string;
  postalCode: string;
  businessHours: string;
  successMessage: string;
};

const defaultLocaleCopy: Record<Locale, ContactPageLocaleSettings> = {
  zh: {
    title: "联系我们", subtitle: "让我们聊聊您的需求", body: "如需了解产品、服务或合作信息，请通过以下方式联系我们。",
    formTitle: "发送留言", formDescription: "填写表单后，我们会尽快回复。", successMessage: "您的留言已提交，我们会尽快联系您。",
    mapTitle: "我们的位置", mapDescription: "查看办公地点和导航信息。", seoTitle: "联系我们", focusKeyword: "联系我们",
    metaDescription: "联系我们，询问产品、服务或支持相关问题。", ogTitle: "联系我们", ogDescription: "联系我们，询问产品、服务或支持相关问题。", ogImageUrl: ""
  },
  en: {
    title: "Contact Us", subtitle: "Let’s discuss what you need", body: "Contact us for product, service, or partnership information.",
    formTitle: "Send a message", formDescription: "Complete the form and our team will get back to you.", successMessage: "Your message has been submitted. We will contact you soon.",
    mapTitle: "Our location", mapDescription: "View our office location and directions.", seoTitle: "Contact Us", focusKeyword: "contact us",
    metaDescription: "Contact us for product, service, or support inquiries.", ogTitle: "Contact Us", ogDescription: "Contact us for product, service, or support inquiries.", ogImageUrl: ""
  },
  es: {
    title: "Contáctanos", subtitle: "Hablemos de tus necesidades", body: "Contáctanos para obtener información sobre productos, servicios o colaboraciones.",
    formTitle: "Enviar un mensaje", formDescription: "Completa el formulario y te responderemos pronto.", successMessage: "Tu mensaje ha sido enviado. Nos pondremos en contacto pronto.",
    mapTitle: "Nuestra ubicación", mapDescription: "Consulta nuestra ubicación y cómo llegar.", seoTitle: "Contáctanos", focusKeyword: "contacto",
    metaDescription: "Contáctanos para consultas sobre productos, servicios o soporte.", ogTitle: "Contáctanos", ogDescription: "Contáctanos para consultas sobre productos, servicios o soporte.", ogImageUrl: ""
  },
  fr: {
    title: "Contactez-nous", subtitle: "Parlons de vos besoins", body: "Contactez-nous pour toute information sur nos produits, services ou partenariats.",
    formTitle: "Envoyer un message", formDescription: "Remplissez le formulaire et nous vous répondrons rapidement.", successMessage: "Votre message a été envoyé. Nous vous contacterons bientôt.",
    mapTitle: "Notre adresse", mapDescription: "Consultez notre adresse et l’itinéraire.", seoTitle: "Contactez-nous", focusKeyword: "contact",
    metaDescription: "Contactez-nous pour toute question sur les produits, services ou l’assistance.", ogTitle: "Contactez-nous", ogDescription: "Contactez-nous pour toute question sur les produits, services ou l’assistance.", ogImageUrl: ""
  },
  ru: {
    title: "Свяжитесь с нами", subtitle: "Обсудим ваши задачи", body: "Свяжитесь с нами по вопросам товаров, услуг или сотрудничества.",
    formTitle: "Отправить сообщение", formDescription: "Заполните форму, и мы ответим вам в ближайшее время.", successMessage: "Ваше сообщение отправлено. Мы скоро свяжемся с вами.",
    mapTitle: "Наш адрес", mapDescription: "Посмотрите адрес и маршрут.", seoTitle: "Свяжитесь с нами", focusKeyword: "контакты",
    metaDescription: "Свяжитесь с нами по вопросам товаров, услуг или поддержки.", ogTitle: "Свяжитесь с нами", ogDescription: "Свяжитесь с нами по вопросам товаров, услуг или поддержки.", ogImageUrl: ""
  },
  ar: {
    title: "اتصل بنا", subtitle: "دعنا نناقش احتياجاتك", body: "تواصل معنا للحصول على معلومات حول المنتجات أو الخدمات أو التعاون.",
    formTitle: "إرسال رسالة", formDescription: "أكمل النموذج وسنتواصل معك قريبًا.", successMessage: "تم إرسال رسالتك. سنتواصل معك قريبًا.",
    mapTitle: "موقعنا", mapDescription: "اعرض موقعنا واتجاهات الوصول.", seoTitle: "اتصل بنا", focusKeyword: "اتصل بنا",
    metaDescription: "تواصل معنا للاستفسارات حول المنتجات أو الخدمات أو الدعم.", ogTitle: "اتصل بنا", ogDescription: "تواصل معنا للاستفسارات حول المنتجات أو الخدمات أو الدعم.", ogImageUrl: ""
  }
};

export const defaultContactPageSettings: ContactPageSettings = {
  enabled: true,
  defaultLocale: "en",
  formEnabled: true,
  mapEnabled: false,
  fields: {
    showCompanyName: true,
    requireCompanyName: false,
    showPhone: true,
    requirePhone: true,
    showSubject: true,
    requireSubject: false
  },
  locales: defaultLocaleCopy
};

export const defaultFloatingContactSettings: FloatingContactSettings = {
  enabled: true,
  desktopEnabled: true,
  mobileEnabled: true,
  position: "right",
  phoneEnabled: false,
  whatsappEnabled: false,
  wechatEnabled: false
};

export const defaultContactSettings: ContactSettings = {
  page: defaultContactPageSettings,
  floating: defaultFloatingContactSettings,
  formEnabled: true,
  notificationEnabled: false,
  recipientEmail: "",
  companyName: "",
  contactEmail: "",
  phoneCountryCode: "+86",
  phoneNumber: "",
  phone: "",
  showFloatingPhone: false,
  whatsappCountryCode: "+86",
  whatsappNumber: "",
  whatsappMessage: "",
  whatsapp: "",
  showFloatingWhatsapp: false,
  wechatId: "",
  wechatQrUrl: "",
  wechatQrOriginalFileName: "",
  wechatQrStoredFileName: "",
  wechatQrMimeType: "",
  wechatQrSize: null,
  wechat: "",
  showFloatingWechat: false,
  address: "",
  country: "",
  region: "",
  city: "",
  streetAddress: "",
  postalCode: "",
  businessHours: "",
  successMessage: defaultLocaleCopy.zh.successMessage
};

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function readBoolean(value: unknown, fallback: boolean) {
  return typeof value === "boolean" ? value : fallback;
}

function readObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function readNullableNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function normalizeLocaleSettings(value: unknown, fallback: ContactPageLocaleSettings) {
  const record = readObject(value);
  return Object.fromEntries(
    Object.entries(fallback).map(([key, defaultValue]) => [key, readString(record[key]) || defaultValue])
  ) as ContactPageLocaleSettings;
}

export function normalizeContactSettings(value: Prisma.JsonValue | undefined): ContactSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return defaultContactSettings;
  }

  const record = value as Record<string, unknown>;
  const page = readObject(record.page);
  const fields = readObject(page.fields);
  const locales = readObject(page.locales);
  const floating = readObject(record.floating);
  const legacySuccessMessage = readString(record.successMessage);
  const legacyFormEnabled = readBoolean(record.formEnabled, defaultContactSettings.formEnabled);
  const legacyPhoneEnabled = readBoolean(record.showFloatingPhone, false);
  const legacyWhatsappEnabled = readBoolean(record.showFloatingWhatsapp, false);
  const legacyWechatEnabled = readBoolean(record.showFloatingWechat, false);
  const normalizedLocales = Object.fromEntries(routing.locales.map((locale) => {
    const fallback = {
      ...defaultLocaleCopy[locale],
      ...(legacySuccessMessage ? { successMessage: legacySuccessMessage } : {})
    };
    return [locale, normalizeLocaleSettings(locales[locale], fallback)];
  })) as Record<Locale, ContactPageLocaleSettings>;
  const pageSettings: ContactPageSettings = {
    enabled: readBoolean(page.enabled, true),
    defaultLocale: routing.locales.includes(page.defaultLocale as Locale)
      ? page.defaultLocale as Locale
      : "en",
    formEnabled: readBoolean(page.formEnabled, legacyFormEnabled),
    mapEnabled: readBoolean(page.mapEnabled, false),
    fields: {
      showCompanyName: readBoolean(fields.showCompanyName, true),
      requireCompanyName: readBoolean(fields.requireCompanyName, false),
      showPhone: readBoolean(fields.showPhone, true),
      requirePhone: readBoolean(fields.requirePhone, true),
      showSubject: readBoolean(fields.showSubject, true),
      requireSubject: readBoolean(fields.requireSubject, false)
    },
    locales: normalizedLocales
  };
  const floatingSettings: FloatingContactSettings = {
    enabled: readBoolean(floating.enabled, true),
    desktopEnabled: readBoolean(floating.desktopEnabled, true),
    mobileEnabled: readBoolean(floating.mobileEnabled, true),
    position: floating.position === "left" ? "left" : "right",
    phoneEnabled: readBoolean(floating.phoneEnabled, legacyPhoneEnabled),
    whatsappEnabled: readBoolean(floating.whatsappEnabled, legacyWhatsappEnabled),
    wechatEnabled: readBoolean(floating.wechatEnabled, legacyWechatEnabled)
  };
  const phoneNumber = readString(record.phoneNumber) || readString(record.phone);
  const whatsappNumber = readString(record.whatsappNumber) || readString(record.whatsapp);
  const wechatId = readString(record.wechatId) || readString(record.wechat);

  return {
    page: pageSettings,
    floating: floatingSettings,
    formEnabled: pageSettings.formEnabled,
    notificationEnabled: readBoolean(record.notificationEnabled, false),
    recipientEmail: readString(record.recipientEmail),
    companyName: readString(record.companyName),
    contactEmail: readString(record.contactEmail),
    phoneCountryCode: readString(record.phoneCountryCode) || "+86",
    phoneNumber,
    phone: readString(record.phone),
    showFloatingPhone: floatingSettings.phoneEnabled,
    whatsappCountryCode: readString(record.whatsappCountryCode) || "+86",
    whatsappNumber,
    whatsappMessage: readString(record.whatsappMessage),
    whatsapp: readString(record.whatsapp),
    showFloatingWhatsapp: floatingSettings.whatsappEnabled,
    wechatId,
    wechatQrUrl: readString(record.wechatQrUrl),
    wechatQrOriginalFileName: readString(record.wechatQrOriginalFileName),
    wechatQrStoredFileName: readString(record.wechatQrStoredFileName),
    wechatQrMimeType: readString(record.wechatQrMimeType),
    wechatQrSize: readNullableNumber(record.wechatQrSize),
    wechat: readString(record.wechat) || wechatId,
    showFloatingWechat: floatingSettings.wechatEnabled,
    address: readString(record.address),
    country: readString(record.country),
    region: readString(record.region),
    city: readString(record.city),
    streetAddress: readString(record.streetAddress),
    postalCode: readString(record.postalCode),
    businessHours: readString(record.businessHours),
    successMessage: normalizedLocales.zh.successMessage
  };
}

export function mergeContactPageSettings(current: ContactSettings, page: ContactPageSettings): ContactSettings {
  return {
    ...current,
    page,
    formEnabled: page.formEnabled,
    successMessage: page.locales.zh.successMessage
  };
}

export function mergeContactChannelSettings(
  current: ContactSettings,
  channels: Partial<Omit<ContactSettings, "page" | "floating">>
): ContactSettings {
  return { ...current, ...channels };
}

export function mergeFloatingContactSettings(
  current: ContactSettings,
  floating: FloatingContactSettings
): ContactSettings {
  return {
    ...current,
    floating,
    showFloatingPhone: floating.phoneEnabled,
    showFloatingWhatsapp: floating.whatsappEnabled,
    showFloatingWechat: floating.wechatEnabled
  };
}

export function getLocalizedContactPageSettings(settings: ContactSettings, locale: Locale) {
  return settings.page.locales[locale]
    || settings.page.locales[settings.page.defaultLocale]
    || settings.page.locales.en;
}

export async function getContactSettings() {
  noStore();
  try {
    const setting = await prisma.systemSetting.findUnique({ where: { key: "contact_settings" } });
    return normalizeContactSettings(setting?.value);
  } catch {
    return defaultContactSettings;
  }
}
