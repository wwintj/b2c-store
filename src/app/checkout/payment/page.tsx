import { noIndexMetadata } from "@/lib/seo/noindex";
import LocalizedCheckoutPaymentPage from "@/app/[locale]/checkout/payment/page";

export const metadata = noIndexMetadata;

export default function CheckoutPaymentPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <LocalizedCheckoutPaymentPage
      params={Promise.resolve({ locale: "zh" })}
      searchParams={searchParams}
    />
  );
}
