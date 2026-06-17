import { noIndexMetadata } from "@/lib/seo/noindex";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { auth } from "@/auth";
import { StorefrontFeatureDisabledState } from "@/components/storefront-feature-disabled-state";
import { CartClearButton, CartQuantityControls } from "@/components/site-cart";
import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import { getCartSummary } from "@/lib/cart";
import { getCartSettings } from "@/lib/settings/cart-settings";

export const metadata = noIndexMetadata;

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function CartPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const [t, cartSettings, session] = await Promise.all([
    getTranslations({ locale, namespace: "cart" }),
    getCartSettings(),
    auth()
  ]);
  const currentLocale = locale as Locale;
  const productsPath = localePathFor("/products", currentLocale);
  const checkoutPath = localePathFor("/checkout", currentLocale);
  const cart = cartSettings.enabled
    ? await getCartSummary({
        userId: session?.user?.id,
        locale: currentLocale
      })
    : null;

  return (
    <StorefrontShell locale={currentLocale}>
      {!cartSettings.enabled ? (
        <StorefrontFeatureDisabledState
          title={t("disabledTitle")}
          description={t("disabledDescription")}
        />
      ) : cart && cart.items.length ? (
        <section className="space-y-6 py-10">
          <div>
            <h1 className="text-3xl font-semibold">{t("title")}</h1>
            <p className="mt-2 text-muted-foreground">{t("description")}</p>
          </div>

          <div className="overflow-x-auto rounded-md border">
            <table className="min-w-[760px] w-full text-left text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-3 py-2 font-medium">{t("product")}</th>
                  <th className="px-3 py-2 font-medium">{t("unitPrice")}</th>
                  <th className="px-3 py-2 font-medium">{t("quantity")}</th>
                  <th className="px-3 py-2 font-medium">{t("subtotal")}</th>
                  <th className="px-3 py-2 font-medium">{t("remove")}</th>
                </tr>
              </thead>
              <tbody>
                {cart.items.map((item) => (
                  <tr key={item.id} className="border-t align-middle">
                    <td className="px-3 py-4">
                      <Link
                        href={localePathFor(`/products/${item.slug}`, currentLocale)}
                        className="flex min-w-0 items-center gap-3 hover:text-primary"
                      >
                        {item.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            className="h-16 w-16 rounded-md border object-contain"
                          />
                        ) : (
                          <span className="h-16 w-16 rounded-md bg-muted" />
                        )}
                        <span className="font-medium">{item.title}</span>
                      </Link>
                    </td>
                    <td className="px-3 py-4">{item.unitPrice}</td>
                    <td className="px-3 py-4">
                      <CartQuantityControls
                        itemId={item.id}
                        quantity={item.quantity}
                        showRemove={false}
                        labels={{
                          quantity: t("quantity"),
                          remove: t("remove"),
                          itemRemoved: t("itemRemoved"),
                          quantityUpdated: t("quantityUpdated"),
                          failedUpdate: t("failedUpdate"),
                          failedRemove: t("failedRemove"),
                          notEnoughStock: t("notEnoughStock")
                        }}
                      />
                    </td>
                    <td className="px-3 py-4 font-medium">{item.subtotal}</td>
                    <td className="px-3 py-4">
                      <CartQuantityControls
                        itemId={item.id}
                        quantity={item.quantity}
                        compact
                        showQuantity={false}
                        labels={{
                          quantity: t("quantity"),
                          remove: t("remove"),
                          itemRemoved: t("itemRemoved"),
                          quantityUpdated: t("quantityUpdated"),
                          failedUpdate: t("failedUpdate"),
                          failedRemove: t("failedRemove"),
                          notEnoughStock: t("notEnoughStock")
                        }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_320px]">
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline">
                <Link href={productsPath}>{t("continueShopping")}</Link>
              </Button>
              <CartClearButton
                label={t("clear")}
                successLabel={t("cartCleared")}
                errorLabel={t("failedUpdate")}
              />
            </div>

            <div className="rounded-md border bg-card p-5">
              <div className="flex items-center justify-between text-lg font-semibold">
                <span>{t("total")}</span>
                <span>{cart.formattedTotal}</span>
              </div>
              <Button asChild className="mt-4 w-full">
                <Link href={checkoutPath}>{t("checkout")}</Link>
              </Button>
            </div>
          </div>
        </section>
      ) : (
        <section className="py-10">
          <div className="max-w-xl rounded-md border bg-muted/30 p-8">
            <h1 className="text-3xl font-semibold">{t("emptyTitle")}</h1>
            <p className="mt-3 text-muted-foreground">{t("emptyDescription")}</p>
            <Button asChild className="mt-5">
              <Link href={productsPath}>{t("continueShopping")}</Link>
            </Button>
          </div>
        </section>
      )}
    </StorefrontShell>
  );
}
