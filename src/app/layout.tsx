import type { Metadata } from "next";
import "./globals.css";
import { getSiteUrl } from "@/lib/seo/metadata";

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: "SSR China",
    template: "%s"
  },
  description: "SSR China official online store.",
  openGraph: {
    siteName: "SSR China",
    type: "website"
  },
  twitter: {
    card: "summary_large_image"
  }
};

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
