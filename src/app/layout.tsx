import type { Metadata } from "next";
import "./globals.css";
import { GoogleAnalytics } from "@/components/google-analytics";
import { CookieConsentProvider } from "@/components/storefront/cookie-consent-provider";
import { getSeoSiteDefaults, getSiteUrl } from "@/lib/seo/metadata";
import { getSearchEngineSubmissionSettings } from "@/lib/seo/search-engine-submission-settings";
import { getCookieConsentSettings } from "@/lib/settings/cookie-consent-settings";
import { getGoogleIntegrationsSettings } from "@/lib/settings/google-integrations-settings";
import { localePathFor } from "@/i18n/locale-detection";
import { routing } from "@/i18n/routing";
import { getLegalPagesSettings } from "@/lib/settings/legal-pages-settings";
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
  const [googleSettings, cookieConsentSettings, legalPagesSettings] = await Promise.all([
    getGoogleIntegrationsSettings(),
    getCookieConsentSettings(),
    getLegalPagesSettings()
  ]);
  const legalPolicyUrls = {
    privacyPolicy: legalPagesSettings.enabled && legalPagesSettings.privacyPolicy.enabled
      ? Object.fromEntries(routing.locales.map((locale) => [locale, localePathFor("/privacy-policy", locale)]))
      : {},
    cookiePolicy: legalPagesSettings.enabled && legalPagesSettings.cookiePolicy.enabled
      ? Object.fromEntries(routing.locales.map((locale) => [locale, localePathFor("/cookie-policy", locale)]))
      : {}
  };

  return (
    <html lang="en">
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
