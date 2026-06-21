import { noIndexMetadata } from "@/lib/seo/noindex";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { auth } from "@/auth";
import { CheckoutErrorToast, PlaceOrderButton } from "@/components/checkout-feedback";
import { CheckoutAddressSelector } from "@/components/checkout-address-selector";
import { CheckoutShippingSummary } from "@/components/checkout-shipping-summary";
import { StorefrontFeatureDisabledState } from "@/components/storefront-feature-disabled-state";
import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { createCheckoutOrder } from "@/lib/order-actions";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import { getCartSummary } from "@/lib/cart";
import { getCountryOptions } from "@/lib/countries";
import { prisma } from "@/lib/prisma";
import { getCartSettings } from "@/lib/settings/cart-settings";
import { getShippingSettings } from "@/lib/settings/shipping-settings";
import { getTaxSettings } from "@/lib/settings/tax-settings";
import { getCurrencySettings } from "@/lib/settings/currency-settings";
import { getCurrencyConversionMultiplier, isCurrencyCode } from "@/lib/currency";

export const metadata = noIndexMetadata;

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
  const [t, cartSettings, shippingSettings, taxSettings, session, currencySettings] = await Promise.all([
    getTranslations({ locale, namespace: "checkout" }),
    getCartSettings(),
    getShippingSettings(),
    getTaxSettings(),
    auth(),
    getCurrencySettings()
  ]);
  const productsPath = localePathFor("/products", currentLocale);
  const countryOptions = getCountryOptions(currentLocale);
  const cart = cartSettings.enabled
    ? await getCartSummary({
        userId: session?.user?.id,
        locale: currentLocale
      })
    : null;
  const shippingConversionMultiplier = cart && isCurrencyCode(cart.currency) && isCurrencyCode(shippingSettings.currency)
    ? getCurrencyConversionMultiplier(shippingSettings.currency, cart.currency, currencySettings.rates) || 1
    : 1;
  const savedAddresses = session?.user?.id
    ? await prisma.userAddress.findMany({
        where: { userId: session.user.id },
        orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }]
      })
    : [];
  const preferredAddress =
    savedAddresses.find((address) => address.isDefault) ??
    savedAddresses[0] ??
    null;
  const recentOrder = session?.user?.id
    ? await prisma.order.findFirst({
        where: {
          userId: session.user.id,
          deletedAt: null
        },
        orderBy: {
          createdAt: "desc"
        },
        select: {
          name: true,
          email: true,
          phone: true,
          shippingName: true,
          shippingPhone: true,
          shippingCountry: true,
          shippingState: true,
          shippingCity: true,
          shippingAddress: true,
          shippingZip: true
        }
      })
    : null;
  const checkoutDefaults = {
    name: preferredAddress?.name ?? recentOrder?.shippingName ?? recentOrder?.name ?? session?.user?.name ?? "",
    email: session?.user?.email ?? recentOrder?.email ?? "",
    phone: preferredAddress?.phone ?? recentOrder?.shippingPhone ?? recentOrder?.phone ?? "",
    country: preferredAddress?.country ?? recentOrder?.shippingCountry ?? "",
    state: preferredAddress?.state ?? recentOrder?.shippingState ?? "",
    city: preferredAddress?.city ?? recentOrder?.shippingCity ?? "",
    address: preferredAddress?.addressLine1 ?? recentOrder?.shippingAddress ?? "",
    addressLine2: preferredAddress?.addressLine2 ?? "",
    postalCode: preferredAddress?.postalCode ?? recentOrder?.shippingZip ?? ""
  };
  const hasPreviousCountryOption = countryOptions.some(
    (country) => country.label === checkoutDefaults.country
  );
  const hasPrefilledCheckoutDetails = Boolean(
    (preferredAddress || recentOrder) &&
      (checkoutDefaults.name ||
        checkoutDefaults.email ||
        checkoutDefaults.phone ||
        checkoutDefaults.country ||
        checkoutDefaults.city ||
        checkoutDefaults.address ||
        checkoutDefaults.postalCode)
  );

  return (
    <StorefrontShell locale={currentLocale}>
      <CheckoutErrorToast
        error={firstSearchParam(query.error)}
        messages={{
          missing_fields: t("errors.missingFields"),
          invalid_email: t("errors.invalidEmail"),
          missing_phone: t("errors.missingPhone"),
          missing_postal_code: t("errors.missingPostalCode"),
          invalid_coupon: t("invalidCouponCode"),
          coupon_inactive: t("couponInactive"),
          coupon_not_started: t("couponNotStarted"),
          coupon_expired: t("couponExpired"),
          minimum_not_met: t("minimumNotMet"),
          usage_limit_reached: t("usageLimitReached"),
          per_user_limit_reached: t("perUserLimitReached"),
          currency_mismatch: t("currencyMismatch"),
          empty_cart: t("emptyCart"),
          cart_disabled: t("disabledTitle"),
          stock: t("errors.stock"),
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
            <form
              id="checkout-order-form"
              action={createCheckoutOrder}
              className="space-y-8 rounded-xl border bg-card p-5 shadow-sm"
            >
              <input type="hidden" name="locale" value={currentLocale} />

              <div>
                <h2 className="text-xl font-semibold">{t("contactInformation")}</h2>
                {hasPrefilledCheckoutDetails ? (
                  <p className="mt-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                    {t("lastOrderPrefillNotice")}
                  </p>
                ) : null}
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <label className="text-sm font-medium">
                    {required(t("name"))}
                    <input
                      name="name"
                      required
                      defaultValue={checkoutDefaults.name}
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
                      defaultValue={checkoutDefaults.email}
                      className={inputClass}
                      autoComplete="email"
                    />
                  </label>
                  <label className="text-sm font-medium sm:col-span-2">
                    {required(t("phone"))}
                    <input
                      name="phone"
                      required
                      defaultValue={checkoutDefaults.phone}
                      className={inputClass}
                      autoComplete="tel"
                    />
                  </label>
                </div>
              </div>

              <div>
                <h2 className="text-xl font-semibold">{t("shippingInformation")}</h2>
                {savedAddresses.length ? (
                  <CheckoutAddressSelector
                    addresses={savedAddresses.map((address) => ({
                      id: address.id,
                      label: address.label,
                      name: address.name,
                      phone: address.phone,
                      country: address.country,
                      state: address.state,
                      city: address.city,
                      addressLine1: address.addressLine1,
                      addressLine2: address.addressLine2,
                      postalCode: address.postalCode,
                      isDefault: address.isDefault
                    }))}
                    labels={{
                      savedAddresses: t("savedAddresses"),
                      defaultAddress: t("defaultAddress"),
                      useNewAddress: t("useNewAddress")
                    }}
                  />
                ) : null}
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <label className="text-sm font-medium">
                    {required(t("country"))}
                    <select
                      name="shippingCountry"
                      required
                      className={inputClass}
                      defaultValue={checkoutDefaults.country}
                    >
                      <option value="" disabled>
                        {t("selectCountry")}
                      </option>
                      {checkoutDefaults.country && !hasPreviousCountryOption ? (
                        <option value={checkoutDefaults.country}>{checkoutDefaults.country}</option>
                      ) : null}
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
                      defaultValue={checkoutDefaults.state}
                      className={inputClass}
                      autoComplete="address-level1"
                    />
                  </label>
                  <label className="text-sm font-medium">
                    {required(t("city"))}
                    <input
                      name="shippingCity"
                      required
                      defaultValue={checkoutDefaults.city}
                      className={inputClass}
                      autoComplete="address-level2"
                    />
                  </label>
                  <label className="text-sm font-medium">
                    {required(t("postalCode"))}
                    <input
                      name="shippingZip"
                      required
                      defaultValue={checkoutDefaults.postalCode}
                      className={inputClass}
                      autoComplete="postal-code"
                    />
                  </label>
                  <label className="text-sm font-medium sm:col-span-2">
                    {required(t("addressLine1"))}
                    <input
                      name="shippingAddress"
                      required
                      defaultValue={checkoutDefaults.address}
                      className={inputClass}
                      autoComplete="street-address"
                    />
                  </label>
                  <label className="text-sm font-medium sm:col-span-2">
                    {t("addressLine2")}
                    <input
                      name="shippingAddressLine2"
                      defaultValue={checkoutDefaults.addressLine2}
                      className={inputClass}
                      autoComplete="address-line2"
                    />
                  </label>
                  <label className="text-sm font-medium sm:col-span-2">
                    {t("orderNote")}
                    <textarea name="customerNote" className={textareaClass} />
                  </label>
                </div>
                {session?.user?.id ? (
                  <div className="mt-4 space-y-2 rounded-md border bg-muted/30 p-4 text-sm">
                    <label className="flex items-center gap-2 font-medium">
                      <input type="checkbox" name="saveAddress" className="h-4 w-4" />
                      {t("saveAddressForNextTime")}
                    </label>
                    <label className="flex items-center gap-2 font-medium">
                      <input type="checkbox" name="setDefaultAddress" className="h-4 w-4" />
                      {t("setAsDefaultAddress")}
                    </label>
                  </div>
                ) : null}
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

              <CheckoutShippingSummary
                settings={shippingSettings}
                taxSettings={taxSettings}
                subtotalCents={cart.totalCents.toString()}
                currency={cart.currency}
                locale={currentLocale}
                items={cart.items.map((item) => ({
                  productType: item.productType,
                  subtotalCents: item.subtotalCents.toString()
                }))}
                initialCountry={checkoutDefaults.country}
                shippingConversionMultiplier={shippingConversionMultiplier}
                messages={{
                  subtotal: t("subtotal"),
                  shipping: t("shipping"),
                  tax: t("tax"),
                  total: t("total"),
                  freeShipping: t("freeShipping"),
                  noShippingRequired: t("noShippingRequired"),
                  taxIncluded: t("taxIncluded"),
                  noTax: t("noTax"),
                  notCalculated: t("notCalculated"),
                  couponCode: t("couponCode"),
                  applyCoupon: t("applyCoupon"),
                  removeCoupon: t("removeCoupon"),
                  discount: t("discount"),
                  couponApplied: t("couponApplied"),
                  invalidCouponCode: t("invalidCouponCode"),
                  couponInactive: t("couponInactive"),
                  couponNotStarted: t("couponNotStarted"),
                  couponExpired: t("couponExpired"),
                  minimumNotMet: t("minimumNotMet"),
                  usageLimitReached: t("usageLimitReached"),
                  perUserLimitReached: t("perUserLimitReached"),
                  currencyMismatch: t("currencyMismatch")
                }}
              />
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
