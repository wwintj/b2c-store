import type { Metadata } from "next";
import "./globals.css";
import { getSiteUrl } from "@/lib/seo/metadata";
import { getSiteSettings } from "@/lib/settings/site-settings";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  const faviconUrl = settings.headerBranding.faviconUrl;

  return {
    metadataBase: new URL(getSiteUrl()),
    title: {
      default: "SSR China",
      template: "%s"
    },
    description: "SSR China official online store.",
    icons: faviconUrl ? { icon: faviconUrl, shortcut: faviconUrl } : undefined,
    openGraph: {
      siteName: "SSR China",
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
