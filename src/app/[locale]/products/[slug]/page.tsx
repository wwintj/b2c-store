import { getTranslations } from "next-intl/server";
import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { getCartSettings } from "@/lib/settings/cart-settings";

export default async function ProductDetailPage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const t = await getTranslations("productDetail");
  const cartSettings = await getCartSettings();

  return (
    <StorefrontShell>
      <section className="grid gap-8 py-10 md:grid-cols-2">
        <div className="aspect-square rounded-md border bg-muted" />
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">{t("placeholder")}</p>
          <h1 className="text-3xl font-semibold">{slug}</h1>
          <p className="text-muted-foreground">{t("description")}</p>
          {cartSettings.enabled ? <Button disabled>{t("addToCart")}</Button> : null}
        </div>
      </section>
    </StorefrontShell>
  );
}
