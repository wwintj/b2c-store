import { getTranslations } from "next-intl/server";
import { StorefrontShell } from "@/components/storefront-shell";

export default async function OrdersPage() {
  const t = await getTranslations("orders");

  return (
    <StorefrontShell>
      <section className="py-10">
        <h1 className="text-3xl font-semibold">{t("title")}</h1>
        <p className="mt-2 text-muted-foreground">{t("description")}</p>
      </section>
    </StorefrontShell>
  );
}
