import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { auth } from "@/auth";
import { CheckoutErrorToast, PlaceOrderButton } from "@/components/checkout-feedback";
import { StorefrontFeatureDisabledState } from "@/components/storefront-feature-disabled-state";
import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { createCheckoutOrder } from "@/lib/order-actions";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import { getCartSummary } from "@/lib/cart";
import { getCountryOptions } from "@/lib/countries";
import { getCartSettings } from "@/lib/settings/cart-settings";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const inputClass = "mt-1 h-11 w-full rounded-md border bg-background px-3 text-sm";
const textareaClass = "mt-1 min-h-24 w-full rounded-md border bg-background px-3 py-2 text-sm";

function required(label: string) {
  return (
    <>
      {label} <span className="text-red-600">*</span>
    </>
  );
}

function firstSearchParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function CheckoutPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  const query = (await searchParams) ?? {};
  const currentLocale = locale as Locale;
  const [t, cartSettings, session] = await Promise.all([
    getTranslations({ locale, namespace: "checkout" }),
    getCartSettings(),
    auth()
  ]);
  const productsPath = localePathFor("/products", currentLocale);
  const countryOptions = getCountryOptions(currentLocale);
  const cart = cartSettings.enabled
    ? await getCartSummary({
        userId: session?.user?.id,
        locale: currentLocale
      })
    : null;

  return (
    <StorefrontShell locale={currentLocale}>
      <CheckoutErrorToast
        error={firstSearchParam(query.error)}
        messages={{
          missing_fields: t("errors.missingFields"),
          invalid_email: t("errors.invalidEmail"),
          missing_postal_code: t("errors.missingPostalCode"),
          empty_cart: t("emptyCart"),
          cart_disabled: t("disabledTitle"),
          failed: t("failedToPlaceOrder")
        }}
      />

      {!cartSettings.enabled ? (
        <StorefrontFeatureDisabledState
          title={t("disabledTitle")}
          description={t("disabledDescription")}
        />
      ) : cart && cart.items.length ? (
        <section className="py-10">
          <div className="mb-8">
            <h1 className="text-3xl font-semibold">{t("title")}</h1>
            <p className="mt-2 text-muted-foreground">{t("secureNote")}</p>
          </div>

          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
            <form action={createCheckoutOrder} className="space-y-8 rounded-xl border bg-card p-5 shadow-sm">
              <input type="hidden" name="locale" value={currentLocale} />

              <div>
                <h2 className="text-xl font-semibold">{t("contactInformation")}</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <label className="text-sm font-medium">
                    {required(t("name"))}
                    <input
                      name="name"
                      required
                      defaultValue={session?.user?.name ?? ""}
                      className={inputClass}
                      autoComplete="name"
                    />
                  </label>
                  <label className="text-sm font-medium">
                    {required(t("email"))}
                    <input
                      name="email"
                      type="email"
                      required
                      defaultValue={session?.user?.email ?? ""}
                      className={inputClass}
                      autoComplete="email"
                    />
                  </label>
                  <label className="text-sm font-medium sm:col-span-2">
                    {t("phone")}
                    <input
                      name="phone"
                      className={inputClass}
                      autoComplete="tel"
                    />
                  </label>
                </div>
              </div>

              <div>
                <h2 className="text-xl font-semibold">{t("shippingInformation")}</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <label className="text-sm font-medium">
                    {required(t("country"))}
                    <select
                      name="shippingCountry"
                      required
                      className={inputClass}
                      defaultValue=""
                    >
                      <option value="" disabled>
                        {t("selectCountry")}
                      </option>
                      {countryOptions.map((country) => (
                        <option key={country.iso2} value={country.label}>
                          {country.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-sm font-medium">
                    {t("state")}
                    <input
                      name="shippingState"
                      className={inputClass}
                      autoComplete="address-level1"
                    />
                  </label>
                  <label className="text-sm font-medium">
                    {required(t("city"))}
                    <input
                      name="shippingCity"
                      required
                      className={inputClass}
                      autoComplete="address-level2"
                    />
                  </label>
                  <label className="text-sm font-medium">
                    {required(t("postalCode"))}
                    <input
                      name="shippingZip"
                      required
                      className={inputClass}
                      autoComplete="postal-code"
                    />
                  </label>
                  <label className="text-sm font-medium sm:col-span-2">
                    {required(t("address"))}
                    <input
                      name="shippingAddress"
                      required
                      className={inputClass}
                      autoComplete="street-address"
                    />
                  </label>
                  <label className="text-sm font-medium sm:col-span-2">
                    {t("orderNote")}
                    <textarea name="customerNote" className={textareaClass} />
                  </label>
                </div>
              </div>

              <PlaceOrderButton label={t("placeOrder")} pendingLabel={t("placingOrder")} />
            </form>

            <aside className="rounded-xl border bg-card p-5 shadow-sm">
              <h2 className="text-xl font-semibold">{t("orderSummary")}</h2>
              <div className="mt-5 space-y-4">
                {cart.items.map((item) => (
                  <div key={item.id} className="grid grid-cols-[64px_minmax(0,1fr)] gap-3">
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
                    <div className="min-w-0">
                      <p className="line-clamp-2 text-sm font-medium">{item.title}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {t("quantity")}: {item.quantity}
                      </p>
                      <div className="mt-2 flex justify-between gap-3 text-sm">
                        <span>{item.unitPrice}</span>
                        <span className="font-medium">{item.subtotal}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-6 space-y-2 border-t pt-4 text-sm">
                <div className="flex justify-between">
                  <span>{t("subtotal")}</span>
                  <span>{cart.formattedTotal}</span>
                </div>
                <div className="flex justify-between">
                  <span>{t("shipping")}</span>
                  <span>{t("free")}</span>
                </div>
                <div className="flex justify-between">
                  <span>{t("tax")}</span>
                  <span>{t("notCalculated")}</span>
                </div>
                <div className="flex justify-between border-t pt-3 text-base font-semibold">
                  <span>{t("total")}</span>
                  <span>{cart.formattedTotal}</span>
                </div>
              </div>
            </aside>
          </div>
        </section>
      ) : (
        <section className="py-10">
          <div className="max-w-xl rounded-md border bg-muted/30 p-8">
            <h1 className="text-3xl font-semibold">{t("emptyCart")}</h1>
            <p className="mt-3 text-muted-foreground">{t("emptyCartDescription")}</p>
            <Button asChild className="mt-5">
              <Link href={productsPath}>{t("continueShopping")}</Link>
            </Button>
          </div>
        </section>
      )}
    </StorefrontShell>
  );
}
