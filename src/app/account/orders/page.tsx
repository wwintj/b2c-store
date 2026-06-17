import { noIndexMetadata } from "@/lib/seo/noindex";
import OrdersPage from "@/app/[locale]/account/orders/page";

export const metadata = noIndexMetadata;

export default function DefaultOrdersPage() {
  return <OrdersPage params={Promise.resolve({ locale: "zh" })} />;
}
