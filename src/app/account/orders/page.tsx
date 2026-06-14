import OrdersPage from "@/app/[locale]/account/orders/page";

export default function DefaultOrdersPage() {
  return <OrdersPage params={Promise.resolve({ locale: "zh" })} />;
}
