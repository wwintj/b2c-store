import OrderDetailPage from "@/app/[locale]/account/orders/[id]/page";

export default async function DefaultOrderDetailPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <OrderDetailPage params={Promise.resolve({ locale: "zh", id })} />;
}
