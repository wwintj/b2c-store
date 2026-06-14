import CartPage from "@/app/[locale]/cart/page";

export default function DefaultCartPage() {
  return <CartPage params={Promise.resolve({ locale: "zh" })} />;
}
