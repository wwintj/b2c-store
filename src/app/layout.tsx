import type { Metadata } from "next";
import "./globals.css";
import { GoogleAnalytics } from "@/components/google-analytics";
import { getSeoSiteDefaults, getSiteUrl } from "@/lib/seo/metadata";
import { getGoogleIntegrationsSettings } from "@/lib/settings/google-integrations-settings";
import { getSiteSettings } from "@/lib/settings/site-settings";

export async function generateMetadata(): Promise<Metadata> {
  const [settings, seoDefaults, googleSettings] = await Promise.all([
    getSiteSettings(),
    getSeoSiteDefaults(),
    getGoogleIntegrationsSettings()
  ]);
  const faviconUrl = settings.headerBranding.faviconUrl;
  const googleVerification = googleSettings.searchConsole.verificationCode;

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
    verification: googleVerification ? { google: googleVerification } : undefined
  };
}

export default async function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  const googleSettings = await getGoogleIntegrationsSettings();

  return (
    <html lang="en">
      <body>
        {children}
        <GoogleAnalytics
          enabled={googleSettings.analytics.enabled}
          measurementId={googleSettings.analytics.measurementId}
          trackAdminVisits={googleSettings.analytics.trackAdminVisits}
        />
      </body>
    </html>
  );
}
