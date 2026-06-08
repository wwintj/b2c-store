import { getTranslations } from "next-intl/server";
import { StorefrontShell } from "@/components/storefront-shell";

export default async function CheckoutPage() {
  const t = await getTranslations("checkout");

  return (
    <StorefrontShell>
      <section className="py-10">
        <h1 className="text-3xl font-semibold">{t("title")}</h1>
        <p className="mt-2 text-muted-foreground">{t("description")}</p>
      </section>
    </StorefrontShell>
  );
}
