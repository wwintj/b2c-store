import { getTranslations } from "next-intl/server";
import { StorefrontFeatureDisabledState } from "@/components/storefront-feature-disabled-state";
import { StorefrontShell } from "@/components/storefront-shell";
import { getCartSettings } from "@/lib/settings/cart-settings";

export default async function CheckoutPage() {
  const t = await getTranslations("checkout");
  const cartSettings = await getCartSettings();

  return (
    <StorefrontShell>
      {cartSettings.enabled ? (
        <section className="py-10">
          <h1 className="text-3xl font-semibold">{t("title")}</h1>
          <p className="mt-2 text-muted-foreground">{t("description")}</p>
        </section>
      ) : (
        <StorefrontFeatureDisabledState
          title={t("disabledTitle")}
          description={t("disabledDescription")}
        />
      )}
    </StorefrontShell>
  );
}
