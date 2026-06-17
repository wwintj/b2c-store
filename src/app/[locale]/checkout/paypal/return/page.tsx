import { noIndexMetadata } from "@/lib/seo/noindex";
import { notFound } from "next/navigation";
import { capturePaypalCheckout } from "@/lib/payment-actions";
import type { Locale } from "@/i18n/routing";

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export const metadata = noIndexMetadata;

export default async function PaypalReturnPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  const token = first(query.token);
  const orderId = first(query.order);

  if (!token || !orderId) notFound();

  await capturePaypalCheckout(token, orderId, locale as Locale);
  return null;
}
