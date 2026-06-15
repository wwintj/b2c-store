import LocalizedCheckoutPaymentPage from "@/app/[locale]/checkout/payment/page";

export default function CheckoutPaymentPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <LocalizedCheckoutPaymentPage
      params={Promise.resolve({ locale: "zh" })}
      searchParams={searchParams}
    />
  );
}
