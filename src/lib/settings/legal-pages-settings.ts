import "server-only";

import { unstable_noStore as noStore } from "next/cache";
import type { Prisma } from "@prisma/client";
import { localePathFor } from "@/i18n/locale-detection";
import { routing, type Locale } from "@/i18n/routing";
import { prisma } from "@/lib/prisma";

/**
 * @deprecated Historical `legal_pages_settings` reader retained only for data
 * recovery compatibility. Public and admin policy pages use ContentPage.
 */
export const legalPagesSettingKey = "legal_pages_settings";

export type LegalPageKey = "privacyPolicy" | "cookiePolicy";

export type LegalPageSettingsEntry = {
  enabled: boolean;
  updatedAt: string;
  titles: Record<Locale, string>;
  content: Record<Locale, string>;
};

export type LegalPagesSettings = {
  enabled: boolean;
  privacyPolicy: LegalPageSettingsEntry;
  cookiePolicy: LegalPageSettingsEntry;
};

const defaultUpdatedAt = "2026-07-08T00:00:00.000Z";

const privacyTitles: Record<Locale, string> = {
  zh: "隐私政策",
  en: "Privacy Policy",
  es: "Política de privacidad",
  fr: "Politique de confidentialité",
  ru: "Политика конфиденциальности",
  ar: "سياسة الخصوصية"
};

const cookieTitles: Record<Locale, string> = {
  zh: "Cookie 政策",
  en: "Cookie Policy",
  es: "Política de cookies",
  fr: "Politique relative aux cookies",
  ru: "Политика использования cookies",
  ar: "سياسة ملفات تعريف الارتباط"
};

const privacyContent: Record<Locale, string> = {
  en: `## Introduction

We are committed to protecting your privacy and explaining how we collect, use, and safeguard information when you use this website.

## Information We Collect

We may collect information you provide directly, such as your name, email address, phone number, shipping details, account details, contact messages, and order information. We may also collect basic technical information such as browser type, device information, pages visited, and usage data.

## How We Use Information

We use information to operate this website, process orders, provide customer support, respond to inquiries, improve site content, prevent abuse, and maintain store security.

## Cookies and Analytics

We use necessary cookies for core site features. Analytics cookies are only used after you give consent through the cookie preferences tool.

## Orders, Payments, and Customer Communication

Order and payment-related information may be used to process purchases, confirm payment status, prevent fraud, and communicate with you about your order or support request.

## Third-Party Services

We may use trusted third-party services for hosting, analytics, payment processing, email delivery, search engine tools, and other operational needs.

## Data Retention

We retain information for as long as reasonably necessary to provide services, maintain business records, resolve disputes, and protect the security of the website.

## Your Rights

Depending on your location, you may have rights to access, correct, delete, or restrict certain personal information. Please contact us if you want to make a privacy-related request.

## International Data Transfers

This website may be operated with service providers in different countries or regions. Information may be processed outside your country or region.

## Contact Us

If you have questions about this policy, please contact us through the contact methods provided on this website.

## Updates to This Policy

We may update this policy from time to time. The latest version will be posted on this page.`,
  zh: `## 简介

我们重视您的隐私，并希望清楚说明您使用本网站时，我们如何收集、使用和保护相关信息。

## 我们收集哪些信息

我们可能收集您主动提供的信息，例如姓名、邮箱、电话、收货信息、账户信息、联系留言和订单信息。我们也可能收集浏览器类型、设备信息、访问页面和基础使用数据等技术信息。

## 我们如何使用信息

我们使用相关信息来运营网站、处理订单、提供客户支持、回复咨询、改进网站内容、防止滥用并维护商城安全。

## Cookie 与访问分析

我们会使用必要 Cookie 支持网站核心功能。分析 Cookie 仅会在您通过 Cookie 偏好工具同意后使用。

## 订单、支付与客户沟通

订单和支付相关信息可能用于处理购买、确认付款状态、防止欺诈，以及就订单或支持请求与您沟通。

## 第三方服务

我们可能使用可信的第三方服务来支持托管、访问分析、支付处理、邮件发送、搜索引擎工具和其他运营需要。

## 数据保留

我们会在合理必要的期限内保留信息，以提供服务、维护业务记录、处理争议并保护网站安全。

## 用户权利

根据您所在地区，您可能有权访问、更正、删除或限制某些个人信息。若您需要提出隐私相关请求，请联系我们。

## 跨境数据传输

本网站可能与不同国家或地区的服务提供商协作，相关信息可能会在您所在国家或地区以外处理。

## 联系我们

如果您对本政策有任何问题，请通过本网站提供的联系方式与我们联系。

## 政策更新

我们可能会不时更新本政策。最新版本会发布在本页面。`,
  es: `## Introducción

Nos comprometemos a proteger tu privacidad y explicar cómo recopilamos, usamos y protegemos la información cuando utilizas este sitio web.

## Información que recopilamos

Podemos recopilar información que nos proporcionas directamente, como nombre, correo electrónico, teléfono, dirección de envío, datos de cuenta, mensajes de contacto e información de pedidos.

## Cómo usamos la información

Usamos la información para operar el sitio, procesar pedidos, ofrecer soporte, responder consultas, mejorar el contenido, prevenir abusos y mantener la seguridad.

## Cookies y analítica

Usamos cookies necesarias para funciones esenciales. Las cookies de analítica solo se usan después de que des tu consentimiento.

## Pedidos, pagos y comunicación

La información de pedidos y pagos puede usarse para procesar compras, confirmar pagos, prevenir fraude y comunicarnos contigo.

## Servicios de terceros

Podemos usar servicios de terceros confiables para alojamiento, analítica, pagos, email, herramientas de búsqueda y otras operaciones.

## Conservación de datos

Conservamos información durante el tiempo razonablemente necesario para prestar servicios, mantener registros, resolver disputas y proteger el sitio.

## Tus derechos

Según tu ubicación, puedes tener derechos para acceder, corregir, eliminar o limitar cierta información personal.

## Transferencias internacionales

La información puede ser procesada fuera de tu país o región por proveedores que apoyan este sitio.

## Contacto

Si tienes preguntas sobre esta política, contáctanos mediante los canales disponibles en el sitio.

## Actualizaciones de esta política

Podemos actualizar esta política ocasionalmente. La versión más reciente estará disponible en esta página.`,
  fr: `## Introduction

Nous nous engageons à protéger votre vie privée et à expliquer comment nous collectons, utilisons et protégeons les informations lorsque vous utilisez ce site.

## Informations collectées

Nous pouvons collecter les informations que vous fournissez, comme le nom, l’adresse e-mail, le téléphone, les informations de livraison, les messages de contact et les informations de commande.

## Utilisation des informations

Nous utilisons ces informations pour exploiter le site, traiter les commandes, fournir une assistance, répondre aux demandes, améliorer le contenu et protéger le site.

## Cookies et analyse

Nous utilisons des cookies nécessaires aux fonctionnalités essentielles. Les cookies d’analyse ne sont utilisés qu’après votre consentement.

## Commandes, paiements et communication

Les informations liées aux commandes et paiements peuvent être utilisées pour traiter les achats, confirmer les paiements, prévenir la fraude et communiquer avec vous.

## Services tiers

Nous pouvons utiliser des services tiers de confiance pour l’hébergement, l’analyse, les paiements, l’e-mail, les outils de recherche et d’autres besoins opérationnels.

## Conservation des données

Nous conservons les informations aussi longtemps que raisonnablement nécessaire pour fournir les services, tenir les registres et protéger le site.

## Vos droits

Selon votre lieu de résidence, vous pouvez disposer de droits d’accès, de correction, de suppression ou de limitation de certaines informations personnelles.

## Transferts internationaux

Les informations peuvent être traitées en dehors de votre pays ou région par des prestataires qui soutiennent ce site.

## Nous contacter

Pour toute question sur cette politique, utilisez les moyens de contact indiqués sur ce site.

## Mises à jour de cette politique

Cette politique peut être mise à jour de temps à autre. La dernière version sera publiée sur cette page.`,
  ru: `## Введение

Мы стремимся защищать вашу конфиденциальность и объяснять, как мы собираем, используем и защищаем информацию при использовании этого сайта.

## Какую информацию мы собираем

Мы можем собирать данные, которые вы предоставляете напрямую: имя, email, телефон, адрес доставки, данные аккаунта, сообщения и информацию о заказах.

## Как мы используем информацию

Мы используем информацию для работы сайта, обработки заказов, поддержки клиентов, ответа на запросы, улучшения контента, предотвращения злоупотреблений и защиты сайта.

## Cookies и аналитика

Мы используем необходимые cookies для основных функций сайта. Аналитические cookies используются только после вашего согласия.

## Заказы, платежи и общение

Информация о заказах и платежах может использоваться для обработки покупок, подтверждения оплаты, предотвращения мошенничества и связи с вами.

## Сторонние сервисы

Мы можем использовать надежные сторонние сервисы для хостинга, аналитики, платежей, email, поисковых инструментов и других операционных задач.

## Хранение данных

Мы храним информацию столько, сколько разумно необходимо для предоставления услуг, ведения записей, разрешения споров и защиты сайта.

## Ваши права

В зависимости от вашего региона вы можете иметь право на доступ, исправление, удаление или ограничение обработки некоторых персональных данных.

## Международная передача данных

Информация может обрабатываться за пределами вашей страны или региона поставщиками услуг, поддерживающими сайт.

## Контакты

Если у вас есть вопросы об этой политике, свяжитесь с нами через контактные способы на сайте.

## Обновления политики

Мы можем периодически обновлять эту политику. Последняя версия будет опубликована на этой странице.`,
  ar: `## المقدمة

نحن نهتم بخصوصيتك ونوضح كيف نجمع المعلومات ونستخدمها ونحميها عند استخدام هذا الموقع.

## المعلومات التي نجمعها

قد نجمع المعلومات التي تقدمها مباشرة، مثل الاسم والبريد الإلكتروني ورقم الهاتف ومعلومات الشحن وبيانات الحساب ورسائل التواصل ومعلومات الطلب.

## كيف نستخدم المعلومات

نستخدم المعلومات لتشغيل الموقع ومعالجة الطلبات وتقديم الدعم والرد على الاستفسارات وتحسين المحتوى ومنع إساءة الاستخدام وحماية الموقع.

## ملفات تعريف الارتباط والتحليلات

نستخدم ملفات تعريف الارتباط الضرورية لوظائف الموقع الأساسية. ولا تُستخدم ملفات التحليلات إلا بعد موافقتك.

## الطلبات والمدفوعات والتواصل

قد تُستخدم معلومات الطلبات والمدفوعات لمعالجة المشتريات وتأكيد حالة الدفع ومنع الاحتيال والتواصل معك.

## خدمات الطرف الثالث

قد نستخدم خدمات موثوقة من أطراف ثالثة للاستضافة والتحليلات ومعالجة المدفوعات والبريد الإلكتروني وأدوات البحث واحتياجات التشغيل الأخرى.

## الاحتفاظ بالبيانات

نحتفظ بالمعلومات للمدة المعقولة اللازمة لتقديم الخدمات وحفظ السجلات وحل النزاعات وحماية الموقع.

## حقوقك

بحسب موقعك، قد تكون لديك حقوق للوصول إلى بعض البيانات الشخصية أو تصحيحها أو حذفها أو تقييد استخدامها.

## نقل البيانات دوليًا

قد تتم معالجة المعلومات خارج بلدك أو منطقتك بواسطة مزودي خدمات يدعمون هذا الموقع.

## تواصل معنا

إذا كانت لديك أسئلة حول هذه السياسة، يرجى التواصل معنا عبر وسائل الاتصال المتاحة في الموقع.

## تحديثات هذه السياسة

قد نقوم بتحديث هذه السياسة من وقت لآخر. سيتم نشر أحدث نسخة في هذه الصفحة.`
};

const cookieContent: Record<Locale, string> = {
  en: `## What Are Cookies

Cookies are small text files stored on your device when you visit a website. They help websites remember information and support common features.

## How We Use Cookies

We use cookies to keep this website secure, remember preferences, support login and cart features, understand site usage, and improve content.

## Necessary Cookies

Necessary cookies are required for core website functions such as security, language preferences, account sessions, checkout, and cart behavior. These cookies are always active.

## Analytics Cookies

Analytics cookies help us understand how visitors use the website. Analytics cookies are only used after you give consent.

## Marketing Cookies

Marketing cookies may be used for advertising, remarketing, or campaign measurement when enabled and consented to.

## Managing Your Cookie Preferences

You can manage your cookie preferences through the cookie banner or the Cookie preferences link in the footer.

## Changes to This Policy

We may update this Cookie Policy from time to time. The latest version will be posted on this page.

## Contact Us

If you have questions about cookies on this website, please contact us through the contact methods provided on this website.`,
  zh: `## 什么是 Cookie

Cookie 是您访问网站时存储在设备上的小型文本文件，用于帮助网站记住信息并支持常用功能。

## 我们如何使用 Cookie

我们使用 Cookie 来保障网站安全、记住偏好、支持登录和购物车功能、了解网站使用情况并改进内容。

## 必要 Cookie

必要 Cookie 用于安全、语言偏好、账户会话、结账和购物车等核心功能，始终启用。

## 分析 Cookie

分析 Cookie 帮助我们了解访客如何使用网站。分析 Cookie 仅会在您同意后使用。

## 营销 Cookie

营销 Cookie 可能用于广告、再营销或活动效果衡量，仅在启用并获得同意后使用。

## 管理 Cookie 偏好

您可以通过 Cookie Banner 或页脚中的 Cookie 偏好入口管理您的 Cookie 设置。

## 政策变更

我们可能会不时更新本 Cookie 政策。最新版本会发布在本页面。

## 联系我们

如果您对本网站 Cookie 使用有任何问题，请通过本网站提供的联系方式与我们联系。`,
  es: `## Qué son las cookies

Las cookies son pequeños archivos de texto almacenados en tu dispositivo cuando visitas un sitio web.

## Cómo usamos las cookies

Usamos cookies para mantener el sitio seguro, recordar preferencias, admitir inicio de sesión y carrito, entender el uso del sitio y mejorar el contenido.

## Cookies necesarias

Las cookies necesarias son imprescindibles para funciones esenciales como seguridad, idioma, sesión, checkout y carrito. Siempre están activas.

## Cookies de analítica

Las cookies de analítica nos ayudan a entender cómo se usa el sitio. Solo se usan después de que des tu consentimiento.

## Cookies de marketing

Las cookies de marketing pueden usarse para publicidad, remarketing o medición de campañas cuando estén habilitadas y consentidas.

## Gestionar tus preferencias

Puedes gestionar tus preferencias desde el banner de cookies o el enlace de preferencias en el footer.

## Cambios en esta política

Podemos actualizar esta política ocasionalmente. La versión más reciente estará en esta página.

## Contacto

Si tienes preguntas sobre las cookies de este sitio, contáctanos mediante los canales disponibles.`,
  fr: `## Que sont les cookies

Les cookies sont de petits fichiers texte stockés sur votre appareil lorsque vous visitez un site web.

## Comment nous utilisons les cookies

Nous utilisons des cookies pour sécuriser le site, mémoriser les préférences, prendre en charge la connexion et le panier, comprendre l’utilisation du site et améliorer le contenu.

## Cookies nécessaires

Les cookies nécessaires sont requis pour les fonctions essentielles comme la sécurité, la langue, les sessions, le paiement et le panier. Ils sont toujours actifs.

## Cookies d’analyse

Les cookies d’analyse nous aident à comprendre l’utilisation du site. Ils ne sont utilisés qu’après votre consentement.

## Cookies marketing

Les cookies marketing peuvent être utilisés pour la publicité, le remarketing ou la mesure des campagnes lorsqu’ils sont activés et acceptés.

## Gérer vos préférences

Vous pouvez gérer vos préférences via la bannière de cookies ou le lien Cookie preferences dans le footer.

## Modifications de cette politique

Cette politique peut être mise à jour de temps à autre. La dernière version sera publiée sur cette page.

## Nous contacter

Pour toute question sur les cookies de ce site, utilisez les moyens de contact indiqués sur le site.`,
  ru: `## Что такое cookies

Cookies — это небольшие текстовые файлы, которые сохраняются на вашем устройстве при посещении сайта.

## Как мы используем cookies

Мы используем cookies для безопасности сайта, запоминания настроек, поддержки входа и корзины, анализа использования сайта и улучшения контента.

## Необходимые cookies

Необходимые cookies требуются для основных функций: безопасности, языка, сессий, оформления заказа и корзины. Они всегда активны.

## Аналитические cookies

Аналитические cookies помогают понять, как посетители используют сайт. Они используются только после вашего согласия.

## Маркетинговые cookies

Маркетинговые cookies могут использоваться для рекламы, ремаркетинга или измерения кампаний, если они включены и вы дали согласие.

## Управление настройками cookies

Вы можете управлять настройками через баннер cookies или ссылку Cookie preferences в футере.

## Изменения этой политики

Мы можем периодически обновлять эту политику. Последняя версия будет опубликована на этой странице.

## Контакты

Если у вас есть вопросы о cookies на этом сайте, свяжитесь с нами через указанные на сайте способы связи.`,
  ar: `## ما هي ملفات تعريف الارتباط

ملفات تعريف الارتباط هي ملفات نصية صغيرة تُخزن على جهازك عند زيارة موقع إلكتروني.

## كيف نستخدم ملفات تعريف الارتباط

نستخدم ملفات تعريف الارتباط للحفاظ على أمان الموقع وتذكر التفضيلات ودعم تسجيل الدخول وسلة التسوق وفهم استخدام الموقع وتحسين المحتوى.

## ملفات تعريف الارتباط الضرورية

الملفات الضرورية مطلوبة لوظائف الموقع الأساسية مثل الأمان واللغة والجلسات والدفع وسلة التسوق. وهي مفعلة دائمًا.

## ملفات التحليلات

تساعدنا ملفات التحليلات على فهم كيفية استخدام الزوار للموقع. ولا تُستخدم إلا بعد موافقتك.

## ملفات التسويق

قد تُستخدم ملفات التسويق للإعلانات أو إعادة التسويق أو قياس الحملات عند تفعيلها والموافقة عليها.

## إدارة تفضيلات ملفات تعريف الارتباط

يمكنك إدارة تفضيلاتك من خلال لافتة ملفات تعريف الارتباط أو رابط Cookie preferences في تذييل الموقع.

## تغييرات هذه السياسة

قد نقوم بتحديث هذه السياسة من وقت لآخر. سيتم نشر أحدث نسخة في هذه الصفحة.

## تواصل معنا

إذا كانت لديك أسئلة حول ملفات تعريف الارتباط في هذا الموقع، يرجى التواصل معنا عبر وسائل الاتصال المتاحة.`
};

export const defaultLegalPagesSettings: LegalPagesSettings = {
  enabled: true,
  privacyPolicy: {
    enabled: true,
    updatedAt: defaultUpdatedAt,
    titles: privacyTitles,
    content: privacyContent
  },
  cookiePolicy: {
    enabled: true,
    updatedAt: defaultUpdatedAt,
    titles: cookieTitles,
    content: cookieContent
  }
};

function readObject(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function readBoolean(value: unknown, fallback: boolean) {
  return typeof value === "boolean" ? value : fallback;
}

function normalizeLocalizedText(value: unknown, fallback: Record<Locale, string>, options: { allowEmpty?: boolean } = {}) {
  const record = readObject(value);
  return Object.fromEntries(
    routing.locales.map((locale) => {
      const hasValue = Object.prototype.hasOwnProperty.call(record, locale);
      const current = readString(record[locale]);
      return [locale, options.allowEmpty && hasValue ? current : current || fallback[locale] || fallback.en];
    })
  ) as Record<Locale, string>;
}

function normalizeEntry(value: unknown, fallback: LegalPageSettingsEntry): LegalPageSettingsEntry {
  const record = readObject(value);
  const updatedAt = readString(record.updatedAt);
  return {
    enabled: readBoolean(record.enabled, fallback.enabled),
    updatedAt: updatedAt || fallback.updatedAt,
    titles: normalizeLocalizedText(record.titles, fallback.titles),
    content: normalizeLocalizedText(record.content, fallback.content, { allowEmpty: true })
  };
}

export function normalizeLegalPagesSettings(value: Prisma.JsonValue | undefined): LegalPagesSettings {
  const record = readObject(value);
  return {
    enabled: readBoolean(record.enabled, defaultLegalPagesSettings.enabled),
    privacyPolicy: normalizeEntry(record.privacyPolicy, defaultLegalPagesSettings.privacyPolicy),
    cookiePolicy: normalizeEntry(record.cookiePolicy, defaultLegalPagesSettings.cookiePolicy)
  };
}

export async function getLegalPagesSettings() {
  noStore();

  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: legalPagesSettingKey },
      select: { value: true }
    });
    return normalizeLegalPagesSettings(setting?.value);
  } catch {
    return defaultLegalPagesSettings;
  }
}

export function legalPagePath(pageKey: LegalPageKey) {
  return pageKey === "privacyPolicy" ? "/privacy-policy" : "/cookie-policy";
}

export function localizedLegalPagePath(pageKey: LegalPageKey, locale: Locale) {
  return localePathFor(legalPagePath(pageKey), locale);
}

export function getLegalPageEntry(settings: LegalPagesSettings, pageKey: LegalPageKey) {
  return pageKey === "privacyPolicy" ? settings.privacyPolicy : settings.cookiePolicy;
}

export function getLegalPageTitle(settings: LegalPagesSettings, pageKey: LegalPageKey, locale: Locale) {
  const entry = getLegalPageEntry(settings, pageKey);
  return entry.titles[locale] || entry.titles.en || defaultLegalPagesSettings[pageKey].titles[locale] || defaultLegalPagesSettings[pageKey].titles.en;
}

export function getLegalPageContent(settings: LegalPagesSettings, pageKey: LegalPageKey, locale: Locale) {
  const entry = getLegalPageEntry(settings, pageKey);
  return entry.content[locale] || entry.content.en || defaultLegalPagesSettings[pageKey].content[locale] || defaultLegalPagesSettings[pageKey].content.en;
}
