import type { Metadata } from "next";
import { headers } from "next/headers";
import "./globals.css";
import { GoogleAnalytics } from "@/components/google-analytics";
import { CookieConsentProvider } from "@/components/storefront/cookie-consent-provider";
import { getSeoSiteDefaults, getSiteUrl } from "@/lib/seo/metadata";
import { getSearchEngineSubmissionSettings } from "@/lib/seo/search-engine-submission-settings";
import { getCookieConsentSettings } from "@/lib/settings/cookie-consent-settings";
import { getGoogleIntegrationsSettings } from "@/lib/settings/google-integrations-settings";
import { localePathFor } from "@/i18n/locale-detection";
import { isLocale, routing } from "@/i18n/routing";
import { seoHrefLangForLocale } from "@/lib/seo/alternate-languages";
import { getPublishedPolicySitemapPages } from "@/lib/content/policies";
import { getSiteSettings } from "@/lib/settings/site-settings";

export async function generateMetadata(): Promise<Metadata> {
  const [settings, seoDefaults, googleSettings, searchEngineSettings] = await Promise.all([
    getSiteSettings(),
    getSeoSiteDefaults(),
    getGoogleIntegrationsSettings(),
    getSearchEngineSubmissionSettings()
  ]);
  const faviconUrl = settings.headerBranding.faviconUrl;
  const googleVerification = googleSettings.searchConsole.verificationCode;
  const verificationOther: Record<string, string> = {};
  if (searchEngineSettings.verification.bing) {
    verificationOther["msvalidate.01"] = searchEngineSettings.verification.bing;
  }
  if (searchEngineSettings.verification.yandex) {
    verificationOther["yandex-verification"] = searchEngineSettings.verification.yandex;
  }
  if (searchEngineSettings.verification.baidu) {
    verificationOther["baidu-site-verification"] = searchEngineSettings.verification.baidu;
  }

  return {
    metadataBase: new URL(getSiteUrl()),
    title: {
      default: seoDefaults.homeTitle,
      template: "%s"
    },
    description: seoDefaults.description,
    icons: faviconUrl ? { icon: faviconUrl, shortcut: faviconUrl } : undefined,
    openGraph: {
      siteName: seoDefaults.siteName,
      type: "website"
    },
    twitter: {
      card: "summary_large_image"
    },
    verification: googleVerification || Object.keys(verificationOther).length
      ? {
          google: googleVerification || undefined,
          other: Object.keys(verificationOther).length ? verificationOther : undefined
        }
      : undefined
  };
}

export default async function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [requestHeaders, googleSettings, cookieConsentSettings, publishedPolicies] = await Promise.all([
    headers(),
    getGoogleIntegrationsSettings(),
    getCookieConsentSettings(),
    getPublishedPolicySitemapPages()
  ]);
  const localeHeader = requestHeaders.get("x-next-intl-locale");
  const localeCandidate = localeHeader ?? undefined;
  const documentLocale = isLocale(localeCandidate) ? localeCandidate : "zh";
  const publishedPolicyKeys = new Set(publishedPolicies.map((page) => page.key));
  const legalPolicyUrls = {
    privacyPolicy: publishedPolicyKeys.has("privacy-policy")
      ? Object.fromEntries(routing.locales.map((locale) => [locale, localePathFor("/privacy-policy", locale)]))
      : {},
    cookiePolicy: publishedPolicyKeys.has("cookie-policy")
      ? Object.fromEntries(routing.locales.map((locale) => [locale, localePathFor("/cookie-policy", locale)]))
      : {}
  };

  return (
    <html
      lang={seoHrefLangForLocale(documentLocale)}
      dir={documentLocale === "ar" ? "rtl" : "ltr"}
    >
      <body>
        {children}
        <CookieConsentProvider settings={cookieConsentSettings} legalPolicyUrls={legalPolicyUrls} />
        <GoogleAnalytics
          enabled={googleSettings.analytics.enabled}
          measurementId={googleSettings.analytics.measurementId}
          trackAdminVisits={googleSettings.analytics.trackAdminVisits}
          cookieConsentEnabled={cookieConsentSettings.enabled}
          cookieConsentVersion={cookieConsentSettings.version}
        />
      </body>
    </html>
  );
}
