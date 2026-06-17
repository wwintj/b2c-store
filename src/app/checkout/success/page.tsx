import { noIndexMetadata } from "@/lib/seo/noindex";
import CheckoutSuccessPage from "@/app/[locale]/checkout/success/page";

export const metadata = noIndexMetadata;

export default function DefaultCheckoutSuccessPage({
  searchParams
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <CheckoutSuccessPage
      params={Promise.resolve({ locale: "zh" })}
      searchParams={searchParams}
    />
  );
}
