import { noIndexMetadata } from "@/lib/seo/noindex";
import LocalizedCheckoutCancelPage from "@/app/[locale]/checkout/cancel/page";

export const metadata = noIndexMetadata;

export default function CheckoutCancelPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <LocalizedCheckoutCancelPage
      params={Promise.resolve({ locale: "zh" })}
      searchParams={searchParams}
    />
  );
}
