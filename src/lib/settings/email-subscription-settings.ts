import { unstable_noStore as noStore } from "next/cache";
import type { Prisma } from "@prisma/client";
import type { Locale } from "@/i18n/routing";
import { prisma } from "@/lib/prisma";

export type SubscriptionLocalizedText = Record<Locale, string>;

export type EmailSubscriptionSettings = {
  enabled: boolean;
  showOnHome: boolean;
  showOnFooter: boolean;
  showOnBlogPost: boolean;
  requireDoubleOptIn: boolean;
  title: SubscriptionLocalizedText;
  description: SubscriptionLocalizedText;
  placeholder: SubscriptionLocalizedText;
  buttonText: SubscriptionLocalizedText;
  successMessage: SubscriptionLocalizedText;
  duplicateMessage: SubscriptionLocalizedText;
  errorMessage: SubscriptionLocalizedText;
  privacyText: SubscriptionLocalizedText;
};

export const subscriptionLocales: Locale[] = ["zh", "en", "es", "fr", "ru", "ar"];

export const defaultEmailSubscriptionSettings: EmailSubscriptionSettings = {
  enabled: true,
  showOnHome: true,
  showOnFooter: true,
  showOnBlogPost: true,
  requireDoubleOptIn: false,
  title: { zh: "订阅最新消息", en: "Stay in the loop", es: "Mantente al día", fr: "Restez informé", ru: "Будьте в курсе", ar: "ابقَ على اطلاع" },
  description: { zh: "订阅新品、文章和商店动态。", en: "Get product news, articles and store updates.", es: "Recibe novedades de productos, artículos y la tienda.", fr: "Recevez les nouveautés produits, articles et boutique.", ru: "Получайте новости о товарах, статьях и магазине.", ar: "احصل على أخبار المنتجات والمقالات والمتجر." },
  placeholder: { zh: "您的邮箱地址", en: "Your email address", es: "Tu correo electrónico", fr: "Votre adresse e-mail", ru: "Ваш email", ar: "بريدك الإلكتروني" },
  buttonText: { zh: "订阅", en: "Subscribe", es: "Suscribirse", fr: "S'abonner", ru: "Подписаться", ar: "اشترك" },
  successMessage: { zh: "订阅成功，感谢关注。", en: "You're subscribed. Thank you!", es: "Suscripción completada. ¡Gracias!", fr: "Inscription réussie. Merci !", ru: "Вы подписаны. Спасибо!", ar: "تم الاشتراك. شكرًا لك!" },
  duplicateMessage: { zh: "此邮箱已经订阅。", en: "This email is already subscribed.", es: "Este correo ya está suscrito.", fr: "Cette adresse est déjà abonnée.", ru: "Этот email уже подписан.", ar: "هذا البريد مشترك بالفعل." },
  errorMessage: { zh: "订阅失败，请稍后再试。", en: "Subscription failed. Please try again.", es: "No se pudo suscribir. Inténtalo de nuevo.", fr: "Échec de l'inscription. Réessayez.", ru: "Не удалось подписаться. Попробуйте снова.", ar: "تعذر الاشتراك. حاول مرة أخرى." },
  privacyText: { zh: "提交即表示您同意接收邮件，可随时退订。", en: "By subscribing, you agree to receive emails. Unsubscribe anytime.", es: "Al suscribirte aceptas recibir correos. Puedes darte de baja cuando quieras.", fr: "En vous abonnant, vous acceptez de recevoir des e-mails. Désabonnement à tout moment.", ru: "Подписываясь, вы соглашаетесь получать письма. Отписаться можно в любое время.", ar: "بالاشتراك توافق على تلقي الرسائل ويمكنك إلغاء الاشتراك في أي وقت." }
};

function localized(value: unknown, fallback: SubscriptionLocalizedText) {
  const record = value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
  return Object.fromEntries(subscriptionLocales.map((locale) => [locale, typeof record[locale] === "string" && record[locale].trim() ? record[locale].trim() : fallback[locale]])) as SubscriptionLocalizedText;
}

export function normalizeEmailSubscriptionSettings(value: Prisma.JsonValue | undefined): EmailSubscriptionSettings {
  const record = value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
  const bool = (key: keyof EmailSubscriptionSettings) => typeof record[key] === "boolean" ? record[key] as boolean : defaultEmailSubscriptionSettings[key] as boolean;
  return {
    enabled: bool("enabled"), showOnHome: bool("showOnHome"), showOnFooter: bool("showOnFooter"),
    showOnBlogPost: bool("showOnBlogPost"), requireDoubleOptIn: bool("requireDoubleOptIn"),
    title: localized(record.title, defaultEmailSubscriptionSettings.title),
    description: localized(record.description, defaultEmailSubscriptionSettings.description),
    placeholder: localized(record.placeholder, defaultEmailSubscriptionSettings.placeholder),
    buttonText: localized(record.buttonText, defaultEmailSubscriptionSettings.buttonText),
    successMessage: localized(record.successMessage, defaultEmailSubscriptionSettings.successMessage),
    duplicateMessage: localized(record.duplicateMessage, defaultEmailSubscriptionSettings.duplicateMessage),
    errorMessage: localized(record.errorMessage, defaultEmailSubscriptionSettings.errorMessage),
    privacyText: localized(record.privacyText, defaultEmailSubscriptionSettings.privacyText)
  };
}

export async function getEmailSubscriptionSettings() {
  noStore();
  try {
    const setting = await prisma.systemSetting.findUnique({ where: { key: "email_subscription_settings" }, select: { value: true } });
    return normalizeEmailSubscriptionSettings(setting?.value);
  } catch {
    return defaultEmailSubscriptionSettings;
  }
}

export function getLocalizedSubscriptionCopy(settings: EmailSubscriptionSettings, locale: Locale) {
  return {
    title: settings.title[locale], description: settings.description[locale], placeholder: settings.placeholder[locale],
    buttonText: settings.buttonText[locale], successMessage: settings.successMessage[locale], duplicateMessage: settings.duplicateMessage[locale],
    errorMessage: settings.errorMessage[locale], privacyText: settings.privacyText[locale]
  };
}
