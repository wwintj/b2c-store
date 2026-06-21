import { notFound } from "next/navigation";
import { UnsubscribeContent } from "@/components/storefront/unsubscribe-content";
import { isLocale } from "@/i18n/routing";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

export default async function LocalizedUnsubscribePage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ token?: string }> }) {
  const [{ locale }, { token = "" }] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  return <UnsubscribeContent locale={locale} token={token} />;
}
