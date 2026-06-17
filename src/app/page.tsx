import { NextIntlClientProvider } from "next-intl";
import { unstable_noStore as noStore } from "next/cache";
import HomePage from "./[locale]/page";
import messages from "../../messages/zh.json";
import { buildPageMetadata, getSeoSiteDefaults } from "@/lib/seo/metadata";
import { getSiteSettings } from "@/lib/settings/site-settings";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata() {
  const settings = await getSiteSettings();
  const seo = settings.homeSeoSettings;
  const defaults = await getSeoSiteDefaults();

  return buildPageMetadata({
    locale: "zh",
    path: "/",
    title: seo.title || defaults.homeTitle,
    description: seo.description || defaults.description
  });
}

export default function RootPage() {
  noStore();

  return (
    <NextIntlClientProvider locale="zh" messages={messages}>
      <HomePage />
    </NextIntlClientProvider>
  );
}
