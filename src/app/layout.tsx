import type { Metadata } from "next";
import "./globals.css";
import { getSeoSiteDefaults, getSiteUrl } from "@/lib/seo/metadata";
import { getSiteSettings } from "@/lib/settings/site-settings";

export async function generateMetadata(): Promise<Metadata> {
  const [settings, seoDefaults] = await Promise.all([getSiteSettings(), getSeoSiteDefaults()]);
  const faviconUrl = settings.headerBranding.faviconUrl;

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
    }
  };
}

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
