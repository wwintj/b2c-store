import { noIndexMetadata } from "@/lib/seo/noindex";
import LocalizedPaypalReturnPage from "@/app/[locale]/checkout/paypal/return/page";

export const metadata = noIndexMetadata;

export default function PaypalReturnPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <LocalizedPaypalReturnPage
      params={Promise.resolve({ locale: "zh" })}
      searchParams={searchParams}
    />
  );
}
