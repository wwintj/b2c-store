import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "B2C Store",
  description: "A single-merchant global B2C storefront."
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
