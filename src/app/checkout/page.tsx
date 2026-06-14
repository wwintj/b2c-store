import CheckoutPage from "@/app/[locale]/checkout/page";

export default function DefaultCheckoutPage() {
  return <CheckoutPage params={Promise.resolve({ locale: "zh" })} />;
}
