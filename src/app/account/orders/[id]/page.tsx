import { noIndexMetadata } from "@/lib/seo/noindex";
import OrderDetailPage from "@/app/[locale]/account/orders/[id]/page";

export const metadata = noIndexMetadata;

export default async function DefaultOrderDetailPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  return <OrderDetailPage params={Promise.resolve({ locale: "zh", id })} searchParams={searchParams} />;
}
