import { NextIntlClientProvider } from "next-intl";
import { unstable_noStore as noStore } from "next/cache";
import HomePage from "./[locale]/page";
import messages from "../../messages/zh.json";
import { buildHomepageMetadata } from "@/lib/seo/homepage-seo";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata() {
  return buildHomepageMetadata("zh");
}

export default function RootPage() {
  noStore();

  return (
    <NextIntlClientProvider locale="zh" messages={messages}>
      <HomePage />
    </NextIntlClientProvider>
  );
}
