"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import type { CookieConsentSettings } from "@/lib/settings/cookie-consent-settings";
import { localePathFor } from "@/i18n/locale-detection";
import { routing, type Locale } from "@/i18n/routing";

export const cookieConsentStorageKey = "b2c_cookie_consent";
export const cookieConsentChangeEvent = "b2c-cookie-consent-change";
export const cookiePreferencesOpenEvent = "b2c-cookie-preferences-open";

export type StoredCookieConsent = {
  version: number;
  necessary: true;
  analytics: boolean;
  marketing: boolean;
  savedAt: string;
};

type LegalPolicyUrls = {
  privacyPolicy?: Partial<Record<Locale, string>>;
  cookiePolicy?: Partial<Record<Locale, string>>;
};

type CookieConsentContextValue = {
  consent: StoredCookieConsent | null;
  openPreferences: () => void;
};

const CookieConsentContext = createContext<CookieConsentContextValue | null>(null);

const copy: Record<Locale, {
  title: string;
  description: string;
  acceptAll: string;
  reject: string;
  manage: string;
  save: string;
  close: string;
  preferencesTitle: string;
  necessary: string;
  necessaryDescription: string;
  analytics: string;
  analyticsDescription: string;
  marketing: string;
  marketingDescription: string;
  alwaysActive: string;
  privacyPolicy: string;
  cookiePolicy: string;
}> = {
  en: {
    title: "We use cookies",
    description: "We use necessary cookies to make this site work. With your consent, we also use analytics cookies to understand site usage and improve our content.",
    acceptAll: "Accept all",
    reject: "Reject non-essential",
    manage: "Cookie preferences",
    save: "Save preferences",
    close: "Close",
    preferencesTitle: "Cookie preferences",
    necessary: "Necessary cookies",
    necessaryDescription: "Required for core site features such as security, language preferences, login, and cart functionality. These are always active.",
    analytics: "Analytics cookies",
    analyticsDescription: "Help us understand how visitors use the site so we can improve content and user experience.",
    marketing: "Marketing cookies",
    marketingDescription: "Used for advertising, remarketing, and campaign measurement when enabled.",
    alwaysActive: "Always active",
    privacyPolicy: "Privacy Policy",
    cookiePolicy: "Cookie Policy"
  },
  zh: {
    title: "我们使用 Cookie",
    description: "我们会使用必要 Cookie 保证网站正常运行。经你同意后，我们也会使用分析 Cookie 来了解网站访问情况并改进内容。",
    acceptAll: "接受全部",
    reject: "拒绝非必要 Cookie",
    manage: "Cookie 偏好设置",
    save: "保存偏好",
    close: "关闭",
    preferencesTitle: "Cookie 偏好设置",
    necessary: "必要 Cookie",
    necessaryDescription: "用于网站安全、语言偏好、登录、购物车等核心功能，始终启用。",
    analytics: "分析 Cookie",
    analyticsDescription: "帮助我们了解访客如何使用网站，以改进内容和用户体验。",
    marketing: "营销 Cookie",
    marketingDescription: "用于广告、再营销和活动效果衡量，启用后才会使用。",
    alwaysActive: "始终启用",
    privacyPolicy: "隐私政策",
    cookiePolicy: "Cookie 政策"
  },
  es: {
    title: "Usamos cookies",
    description: "Usamos cookies necesarias para que el sitio funcione. Con tu consentimiento, también usamos cookies de analítica para entender el uso del sitio y mejorar el contenido.",
    acceptAll: "Aceptar todo",
    reject: "Rechazar no esenciales",
    manage: "Preferencias de cookies",
    save: "Guardar preferencias",
    close: "Cerrar",
    preferencesTitle: "Preferencias de cookies",
    necessary: "Cookies necesarias",
    necessaryDescription: "Necesarias para seguridad, idioma, inicio de sesión y carrito. Siempre están activas.",
    analytics: "Cookies de analítica",
    analyticsDescription: "Nos ayudan a entender cómo se usa el sitio para mejorar contenido y experiencia.",
    marketing: "Cookies de marketing",
    marketingDescription: "Usadas para publicidad, remarketing y medición de campañas cuando están habilitadas.",
    alwaysActive: "Siempre activas",
    privacyPolicy: "Política de privacidad",
    cookiePolicy: "Política de cookies"
  },
  fr: {
    title: "Nous utilisons des cookies",
    description: "Nous utilisons des cookies nécessaires au fonctionnement du site. Avec votre accord, nous utilisons aussi des cookies d’analyse pour améliorer le contenu.",
    acceptAll: "Tout accepter",
    reject: "Refuser les non essentiels",
    manage: "Préférences des cookies",
    save: "Enregistrer les préférences",
    close: "Fermer",
    preferencesTitle: "Préférences de cookies",
    necessary: "Cookies nécessaires",
    necessaryDescription: "Requis pour la sécurité, la langue, la connexion et le panier. Ils sont toujours actifs.",
    analytics: "Cookies d’analyse",
    analyticsDescription: "Ils nous aident à comprendre l’utilisation du site afin d’améliorer l’expérience.",
    marketing: "Cookies marketing",
    marketingDescription: "Utilisés pour la publicité, le remarketing et la mesure des campagnes lorsqu’ils sont activés.",
    alwaysActive: "Toujours actifs",
    privacyPolicy: "Politique de confidentialité",
    cookiePolicy: "Politique de cookies"
  },
  ru: {
    title: "Мы используем cookie",
    description: "Мы используем необходимые cookie для работы сайта. С вашего согласия мы также используем аналитические cookie для улучшения контента.",
    acceptAll: "Принять все",
    reject: "Отклонить необязательные",
    manage: "Настройки cookies",
    save: "Сохранить настройки",
    close: "Закрыть",
    preferencesTitle: "Настройки cookie",
    necessary: "Необходимые cookie",
    necessaryDescription: "Нужны для безопасности, языка, входа и корзины. Они всегда активны.",
    analytics: "Аналитические cookie",
    analyticsDescription: "Помогают понять, как посетители используют сайт, чтобы улучшать контент и опыт.",
    marketing: "Маркетинговые cookie",
    marketingDescription: "Используются для рекламы, ремаркетинга и оценки кампаний, если включены.",
    alwaysActive: "Всегда активны",
    privacyPolicy: "Политика конфиденциальности",
    cookiePolicy: "Политика cookie"
  },
  ar: {
    title: "نستخدم ملفات تعريف الارتباط",
    description: "نستخدم ملفات تعريف ارتباط ضرورية لتشغيل الموقع. وبموافقتك، نستخدم ملفات التحليلات لفهم الاستخدام وتحسين المحتوى.",
    acceptAll: "قبول الكل",
    reject: "رفض غير الضرورية",
    manage: "تفضيلات ملفات تعريف الارتباط",
    save: "حفظ التفضيلات",
    close: "إغلاق",
    preferencesTitle: "تفضيلات ملفات الارتباط",
    necessary: "ملفات ضرورية",
    necessaryDescription: "مطلوبة للأمان وتفضيلات اللغة وتسجيل الدخول وسلة التسوق. وهي مفعلة دائمًا.",
    analytics: "ملفات التحليلات",
    analyticsDescription: "تساعدنا على فهم استخدام الموقع لتحسين المحتوى وتجربة المستخدم.",
    marketing: "ملفات التسويق",
    marketingDescription: "تستخدم للإعلانات وإعادة التسويق وقياس الحملات عند تفعيلها.",
    alwaysActive: "مفعلة دائمًا",
    privacyPolicy: "سياسة الخصوصية",
    cookiePolicy: "سياسة ملفات الارتباط"
  }
};

function localeFromPath(pathname: string | null): Locale {
  const first = pathname?.split("/").filter(Boolean)[0];
  return routing.locales.includes(first as Locale) ? first as Locale : routing.defaultLocale;
}

function readStoredConsent(version: number) {
  try {
    const raw = window.localStorage.getItem(cookieConsentStorageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredCookieConsent>;
    if (parsed.version !== version || parsed.necessary !== true) return null;
    return {
      version,
      necessary: true,
      analytics: parsed.analytics === true,
      marketing: parsed.marketing === true,
      savedAt: typeof parsed.savedAt === "string" ? parsed.savedAt : new Date().toISOString()
    } satisfies StoredCookieConsent;
  } catch {
    return null;
  }
}

function saveStoredConsent(consent: StoredCookieConsent) {
  try {
    window.localStorage.setItem(cookieConsentStorageKey, JSON.stringify(consent));
  } catch {
    // localStorage can be unavailable in private contexts; keep in-memory state.
  }
  window.dispatchEvent(new CustomEvent(cookieConsentChangeEvent, { detail: consent }));
}

export function useCookieConsent() {
  return useContext(CookieConsentContext);
}

export function CookieConsentProvider({
  settings,
  legalPolicyUrls
}: {
  settings: CookieConsentSettings;
  legalPolicyUrls?: LegalPolicyUrls;
}) {
  const pathname = usePathname();
  const locale = localeFromPath(pathname);
  const t = copy[locale];
  const policySettings = {
    ...settings,
    privacyPolicyUrl: settings.privacyPolicyUrl || legalPolicyUrls?.privacyPolicy?.[locale] || localePathFor("/privacy-policy", locale),
    cookiePolicyUrl: settings.cookiePolicyUrl || legalPolicyUrls?.cookiePolicy?.[locale] || localePathFor("/cookie-policy", locale)
  };
  const isAdminPath = pathname === "/admin" || Boolean(pathname?.startsWith("/admin/"));
  const [mounted, setMounted] = useState(false);
  const [consent, setConsent] = useState<StoredCookieConsent | null>(null);
  const [showBanner, setShowBanner] = useState(false);
  const [showPreferences, setShowPreferences] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (!settings.enabled || isAdminPath) return;
    const stored = readStoredConsent(settings.version);
    setConsent(stored);
    setAnalytics(stored?.analytics ?? false);
    setMarketing(stored?.marketing ?? false);
    setShowBanner(!stored);
  }, [isAdminPath, settings]);

  useEffect(() => {
    const open = () => {
      if (!settings.enabled || isAdminPath) return;
      setShowPreferences(true);
      setShowBanner(false);
    };
    window.addEventListener(cookiePreferencesOpenEvent, open);
    return () => window.removeEventListener(cookiePreferencesOpenEvent, open);
  }, [isAdminPath, settings.enabled]);

  const value = useMemo(() => ({
    consent,
    openPreferences: () => {
      setShowPreferences(true);
      setShowBanner(false);
    }
  }), [consent]);

  if (!mounted || !settings.enabled || isAdminPath) {
    return null;
  }

  function persist(next: { analytics: boolean; marketing: boolean }) {
    const nextConsent: StoredCookieConsent = {
      version: settings.version,
      necessary: true,
      analytics: settings.categories.analytics.enabled && next.analytics,
      marketing: settings.categories.marketing.enabled && next.marketing,
      savedAt: new Date().toISOString()
    };
    setConsent(nextConsent);
    setAnalytics(nextConsent.analytics);
    setMarketing(nextConsent.marketing);
    setShowBanner(false);
    setShowPreferences(false);
    saveStoredConsent(nextConsent);
  }

  return (
    <CookieConsentContext.Provider value={value}>
      {showBanner ? (
        <div className="fixed inset-x-3 bottom-3 z-[90] mx-auto max-w-5xl rounded-2xl border bg-background p-4 shadow-2xl md:bottom-5 md:p-5">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
            <div>
              <h2 className="text-base font-semibold">{t.title}</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{t.description}</p>
              {settings.showManageButton ? (
                <button
                  type="button"
                  onClick={() => setShowPreferences(true)}
                  className="mt-3 inline-flex text-sm font-medium text-primary underline underline-offset-4 hover:text-primary/80"
                >
                  {t.manage}
                </button>
              ) : null}
              <PolicyLinks settings={policySettings} labels={t} />
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:min-w-80">
              {settings.showRejectButton ? <button type="button" onClick={() => persist({ analytics: false, marketing: false })} className="min-h-11 rounded-md border px-4 py-2 text-sm font-medium hover:bg-muted">{t.reject}</button> : null}
              <button type="button" onClick={() => persist({ analytics: true, marketing: true })} className="min-h-11 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">{t.acceptAll}</button>
            </div>
          </div>
        </div>
      ) : null}

      {showPreferences ? (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 p-4">
          <section role="dialog" aria-modal="true" aria-labelledby="cookie-preferences-title" className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border bg-background p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="cookie-preferences-title" className="text-lg font-semibold">{t.preferencesTitle}</h2>
                <p className="mt-2 text-sm text-muted-foreground">{t.description}</p>
              </div>
              <button type="button" onClick={() => setShowPreferences(false)} className="rounded-md border px-3 py-1 text-sm hover:bg-muted">{t.close}</button>
            </div>
            <div className="mt-5 space-y-3">
              <CookieCategory title={t.necessary} description={t.necessaryDescription} trailing={t.alwaysActive} />
              {settings.categories.analytics.enabled ? (
                <CookieCategory title={t.analytics} description={t.analyticsDescription}>
                  <input type="checkbox" checked={analytics} onChange={(event) => setAnalytics(event.target.checked)} className="h-5 w-5" />
                </CookieCategory>
              ) : null}
              {settings.categories.marketing.enabled ? (
                <CookieCategory title={t.marketing} description={t.marketingDescription}>
                  <input type="checkbox" checked={marketing} onChange={(event) => setMarketing(event.target.checked)} className="h-5 w-5" />
                </CookieCategory>
              ) : null}
            </div>
            <PolicyLinks settings={policySettings} labels={t} />
            <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:flex-nowrap sm:items-center sm:justify-end">
              <button type="button" onClick={() => persist({ analytics: false, marketing: false })} className="min-h-10 whitespace-nowrap rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted">{t.reject}</button>
              <button type="button" onClick={() => persist({ analytics, marketing })} className="min-h-10 whitespace-nowrap rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">{t.save}</button>
              <button type="button" onClick={() => persist({ analytics: true, marketing: true })} className="min-h-10 whitespace-nowrap rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted">{t.acceptAll}</button>
            </div>
          </section>
        </div>
      ) : null}
    </CookieConsentContext.Provider>
  );
}

function CookieCategory({
  title,
  description,
  trailing,
  children
}: {
  title: string;
  description: string;
  trailing?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-xl border bg-muted/20 p-4">
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>
      </div>
      <div className="shrink-0 text-sm font-medium text-muted-foreground">{children || trailing}</div>
    </div>
  );
}

function PolicyLinks({
  settings,
  labels
}: {
  settings: CookieConsentSettings;
  labels: (typeof copy)[Locale];
}) {
  const links = [
    settings.privacyPolicyUrl ? { href: settings.privacyPolicyUrl, label: labels.privacyPolicy } : null,
    settings.cookiePolicyUrl ? { href: settings.cookiePolicyUrl, label: labels.cookiePolicy } : null
  ].filter((item): item is { href: string; label: string } => Boolean(item));

  if (!links.length) return null;

  return (
    <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted-foreground">
      {links.map((link) => link.href.startsWith("http") ? (
        <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-foreground">{link.label}</a>
      ) : (
        <Link key={link.href} href={link.href} className="underline underline-offset-4 hover:text-foreground">{link.label}</Link>
      ))}
    </div>
  );
}
