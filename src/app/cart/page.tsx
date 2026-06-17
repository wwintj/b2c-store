import { noIndexMetadata } from "@/lib/seo/noindex";
import CartPage from "@/app/[locale]/cart/page";

export const metadata = noIndexMetadata;

export default function DefaultCartPage() {
  return <CartPage params={Promise.resolve({ locale: "zh" })} />;
}
