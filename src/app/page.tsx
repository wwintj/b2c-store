import { NextIntlClientProvider } from "next-intl";
import { unstable_noStore as noStore } from "next/cache";
import type { Metadata } from "next";
import HomePage from "./[locale]/page";
import messages from "../../messages/zh.json";
import { getSiteSettings } from "@/lib/settings/site-settings";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  const seo = settings.homeSeoSettings;

  return {
    title: seo.title || settings.frontendSiteName,
    description:
      seo.description ||
      "Browse available products, digital goods, and services."
  };
}

export default function RootPage() {
  noStore();

  return (
    <NextIntlClientProvider locale="zh" messages={messages}>
      <HomePage />
    </NextIntlClientProvider>
  );
}
