import CheckoutPage from "@/app/[locale]/checkout/page";

export default function DefaultCheckoutPage({
  searchParams
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <CheckoutPage
      params={Promise.resolve({ locale: "zh" })}
      searchParams={searchParams}
    />
  );
}
