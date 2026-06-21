import { unstable_noStore as noStore } from "next/cache";
import type { Prisma } from "@prisma/client";
import type { Locale } from "@/i18n/routing";
import { prisma } from "@/lib/prisma";

export type SubscriptionLocalizedText = Record<Locale, string>;
export type SubscriptionPlacementCopy = {
  title: SubscriptionLocalizedText;
  description: SubscriptionLocalizedText;
  placeholder: SubscriptionLocalizedText;
  buttonText: SubscriptionLocalizedText;
  privacyText: SubscriptionLocalizedText;
};
export type SubscriptionFeedbackCopy = {
  successMessage: SubscriptionLocalizedText;
  duplicateMessage: SubscriptionLocalizedText;
  errorMessage: SubscriptionLocalizedText;
  invalidEmailMessage: SubscriptionLocalizedText;
};
export type EmailSubscriptionSettings = {
  enabled: boolean;
  showOnHome: boolean;
  showOnFooter: boolean;
  showOnBlogPost: boolean;
  requireDoubleOptIn: boolean;
  footerDisplayMode: "banner" | "compact" | "column";
  home: SubscriptionPlacementCopy;
  footer: SubscriptionPlacementCopy;
  blogPost: SubscriptionPlacementCopy;
  messages: SubscriptionFeedbackCopy;
};

export const subscriptionLocales: Locale[] = ["zh", "en", "es", "fr", "ru", "ar"];

const text = (zh: string, en: string, es: string, fr: string, ru: string, ar: string): SubscriptionLocalizedText => ({ zh, en, es, fr, ru, ar });
const placement = (title: SubscriptionLocalizedText, description: SubscriptionLocalizedText, privacyText: SubscriptionLocalizedText): SubscriptionPlacementCopy => ({
  title,
  description,
  placeholder: text("请输入邮箱地址", "Your email address", "Tu correo electrónico", "Votre adresse e-mail", "Ваш адрес электронной почты", "عنوان بريدك الإلكتروني"),
  buttonText: text("订阅", "Subscribe", "Suscribirse", "S’abonner", "Подписаться", "اشترك"),
  privacyText
});

export const defaultEmailSubscriptionSettings: EmailSubscriptionSettings = {
  enabled: true,
  showOnHome: true,
  showOnFooter: true,
  showOnBlogPost: true,
  requireDoubleOptIn: false,
  footerDisplayMode: "banner",
  home: placement(
    text("订阅邮件更新", "Join Our Newsletter", "Únete a nuestro boletín", "Inscrivez-vous à notre newsletter", "Подпишитесь на нашу рассылку", "اشترك في نشرتنا البريدية"),
    text("第一时间获取新品、功能更新和专属优惠。", "Be the first to receive updates on new products, product improvements, and exclusive offers.", "Recibe antes que nadie novedades de productos, mejoras y ofertas exclusivas.", "Soyez parmi les premiers informés des nouveautés, améliorations et offres exclusives.", "Узнавайте первыми о новинках, улучшениях продуктов и специальных предложениях.", "كن أول من يصله جديد المنتجات والتحسينات والعروض الحصرية."),
    text("我们只发送有价值的更新，你可以随时退订。", "We’ll only send useful updates. You can unsubscribe at any time.", "Solo enviaremos novedades útiles. Puedes darte de baja cuando quieras.", "Nous n’envoyons que des informations utiles. Désabonnement à tout moment.", "Только полезные новости. Вы сможете отписаться в любое время.", "سنرسل تحديثات مفيدة فقط، ويمكنك إلغاء الاشتراك في أي وقت.")
  ),
  footer: placement(
    text("订阅我们的邮件更新", "Join Our Newsletter", "Suscríbete a nuestro boletín", "Rejoignez notre newsletter", "Подпишитесь на новости", "اشترك في نشرتنا البريدية"),
    text("获取产品动态、实用内容和专属优惠。", "Get product updates, insights, and exclusive offers delivered to your inbox.", "Recibe novedades de productos, contenidos útiles y ofertas exclusivas.", "Recevez nos nouveautés, conseils et offres exclusives directement par e-mail.", "Получайте новости о продуктах, полезные материалы и специальные предложения.", "احصل على تحديثات المنتجات والمحتوى المفيد والعروض الحصرية."),
    text("订阅后可获取产品更新、实用内容和特别优惠。", "Sign up for product updates, insights, and special offers.", "Recibe novedades, consejos y ofertas especiales.", "Inscrivez-vous pour recevoir nouveautés, conseils et offres spéciales.", "Подпишитесь на обновления, полезные материалы и специальные предложения.", "اشترك لتصلك تحديثات المنتجات والمعلومات المفيدة والعروض الخاصة.")
  ),
  blogPost: placement(
    text("喜欢这篇内容？", "Enjoyed this article?", "¿Te gustó este artículo?", "Cet article vous a plu ?", "Понравилась статья?", "هل أعجبك هذا المقال؟"),
    text("订阅后获取更多教程、观点和产品更新。", "Subscribe for more guides, insights, and product updates.", "Suscríbete para recibir más guías, ideas y novedades de productos.", "Abonnez-vous pour recevoir plus de guides, conseils et nouveautés produits.", "Подпишитесь, чтобы получать больше руководств, идей и новостей о продуктах.", "اشترك للحصول على المزيد من الأدلة والأفكار وتحديثات المنتجات."),
    text("无垃圾邮件，你可以随时退订。", "No spam. Unsubscribe at any time.", "Sin spam. Puedes darte de baja cuando quieras.", "Pas de spam. Désabonnement à tout moment.", "Без спама. Отписаться можно в любое время.", "لا رسائل مزعجة، ويمكنك إلغاء الاشتراك في أي وقت.")
  ),
  messages: {
    successMessage: text("订阅成功。", "Thanks for subscribing.", "Gracias por suscribirte.", "Merci pour votre inscription.", "Спасибо за подписку.", "شكرًا لاشتراكك."),
    duplicateMessage: text("这个邮箱已经订阅过了。", "This email is already subscribed.", "Este correo ya está suscrito.", "Cette adresse e-mail est déjà inscrite.", "Этот адрес уже подписан.", "هذا البريد مشترك بالفعل."),
    errorMessage: text("提交失败，请稍后重试。", "Something went wrong. Please try again.", "Algo salió mal. Inténtalo de nuevo.", "Une erreur est survenue. Veuillez réessayer.", "Что-то пошло не так. Попробуйте ещё раз.", "حدث خطأ. يرجى المحاولة مرة أخرى."),
    invalidEmailMessage: text("请输入有效的邮箱地址。", "Please enter a valid email address.", "Introduce una dirección de correo válida.", "Veuillez saisir une adresse e-mail valide.", "Введите корректный адрес электронной почты.", "يرجى إدخال عنوان بريد إلكتروني صالح.")
  }
};

function record(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function localized(value: unknown, fallback: SubscriptionLocalizedText, legacyValue?: unknown, allowEmpty = false) {
  const source = record(value);
  const legacy = record(legacyValue);
  return Object.fromEntries(subscriptionLocales.map((locale) => {
    if (typeof source[locale] === "string") {
      const currentText = source[locale].trim();
      if (allowEmpty || currentText) return [locale, currentText];
    }
    if (typeof legacy[locale] === "string") {
      const legacyText = legacy[locale].trim();
      if (allowEmpty || legacyText) return [locale, legacyText];
    }
    return [locale, fallback[locale]];
  })) as SubscriptionLocalizedText;
}

function normalizePlacement(value: unknown, fallback: SubscriptionPlacementCopy, legacy: Record<string, unknown>): SubscriptionPlacementCopy {
  const source = record(value);
  return {
    title: localized(source.title, fallback.title, legacy.title),
    description: localized(source.description, fallback.description, legacy.description, true),
    placeholder: localized(source.placeholder, fallback.placeholder, legacy.placeholder),
    buttonText: localized(source.buttonText, fallback.buttonText, legacy.buttonText),
    privacyText: localized(source.privacyText, fallback.privacyText, legacy.privacyText, true)
  };
}

export function normalizeEmailSubscriptionSettings(value: Prisma.JsonValue | undefined): EmailSubscriptionSettings {
  const source = record(value);
  const bool = (key: "enabled" | "showOnHome" | "showOnFooter" | "showOnBlogPost" | "requireDoubleOptIn") => typeof source[key] === "boolean" ? source[key] as boolean : defaultEmailSubscriptionSettings[key];
  const feedback = record(source.messages);
  return {
    enabled: bool("enabled"),
    showOnHome: bool("showOnHome"),
    showOnFooter: bool("showOnFooter"),
    showOnBlogPost: bool("showOnBlogPost"),
    requireDoubleOptIn: bool("requireDoubleOptIn"),
    footerDisplayMode: source.footerDisplayMode === "compact" || source.footerDisplayMode === "column" ? source.footerDisplayMode : "banner",
    home: normalizePlacement(source.home, defaultEmailSubscriptionSettings.home, source),
    footer: normalizePlacement(source.footer, defaultEmailSubscriptionSettings.footer, source),
    blogPost: normalizePlacement(source.blogPost, defaultEmailSubscriptionSettings.blogPost, source),
    messages: {
      successMessage: localized(feedback.successMessage, defaultEmailSubscriptionSettings.messages.successMessage, source.successMessage),
      duplicateMessage: localized(feedback.duplicateMessage, defaultEmailSubscriptionSettings.messages.duplicateMessage, source.duplicateMessage),
      errorMessage: localized(feedback.errorMessage, defaultEmailSubscriptionSettings.messages.errorMessage, source.errorMessage),
      invalidEmailMessage: localized(feedback.invalidEmailMessage, defaultEmailSubscriptionSettings.messages.invalidEmailMessage, source.invalidEmailMessage)
    }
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

export function getLocalizedSubscriptionCopy(settings: EmailSubscriptionSettings, locale: Locale, placementKey: "home" | "footer" | "blogPost") {
  const placementCopy = settings[placementKey];
  return {
    title: placementCopy.title[locale],
    description: placementCopy.description[locale],
    placeholder: placementCopy.placeholder[locale],
    buttonText: placementCopy.buttonText[locale],
    privacyText: placementCopy.privacyText[locale],
    successMessage: settings.messages.successMessage[locale],
    duplicateMessage: settings.messages.duplicateMessage[locale],
    errorMessage: settings.messages.errorMessage[locale],
    invalidEmailMessage: settings.messages.invalidEmailMessage[locale]
  };
}
