import { noIndexMetadata } from "@/lib/seo/noindex";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { AddressStatusToast } from "@/components/address-feedback";
import { AddressForm } from "@/components/address-form";
import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import { getCountryOptions } from "@/lib/countries";
import { prisma } from "@/lib/prisma";

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export const metadata = noIndexMetadata;

export default async function EditAddressPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ locale, id }, query] = await Promise.all([params, searchParams]);
  const currentLocale = locale as Locale;
  const [t, session] = await Promise.all([
    getTranslations({ locale, namespace: "addresses" }),
    auth()
  ]);
  const addressesPath = localePathFor("/account/addresses", currentLocale);
  const loginPath = `${localePathFor("/login", currentLocale)}?callbackUrl=${encodeURIComponent(addressesPath)}`;
  const error = first(query.error);
  const saved = first(query.saved);

  const address = session?.user?.id
    ? await prisma.userAddress.findFirst({
        where: {
          id,
          userId: session.user.id
        }
      })
    : null;

  if (session?.user && !address) {
    notFound();
  }

  return (
    <StorefrontShell locale={currentLocale}>
      <AddressStatusToast
        status={error ? `error:${error}` : saved ? "1" : undefined}
        messages={{
          "1": t("addressSaved"),
          missing_fields: t("failedToSaveAddress"),
          not_found: t("failedToSaveAddress"),
          failed: t("failedToSaveAddress")
        }}
      />

      {!session?.user ? (
        <section className="py-10">
          <div className="max-w-xl rounded-md border bg-muted/30 p-8">
            <h1 className="text-3xl font-semibold">{t("loginRequiredTitle")}</h1>
            <p className="mt-3 text-muted-foreground">{t("loginRequiredDescription")}</p>
            <Button asChild className="mt-5">
              <Link href={loginPath}>{t("loginAction")}</Link>
            </Button>
          </div>
        </section>
      ) : address ? (
        <section className="space-y-6 py-10">
          <div>
            <Link
              href={addressesPath}
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              {t("backToAddresses")}
            </Link>
            <h1 className="mt-2 text-3xl font-semibold">{t("editAddress")}</h1>
          </div>
          <AddressForm
            mode="edit"
            locale={currentLocale}
            address={address}
            countries={getCountryOptions(currentLocale)}
            labels={{
              label: t("label"),
              name: t("name"),
              phone: t("phone"),
              country: t("country"),
              selectCountry: t("selectCountry"),
              state: t("state"),
              city: t("city"),
              addressLine1: t("addressLine1"),
              addressLine2: t("addressLine2"),
              postalCode: t("postalCode"),
              setAsDefault: t("setAsDefaultAddress"),
              save: t("saveAddress"),
              saving: t("saving")
            }}
          />
        </section>
      ) : null}
    </StorefrontShell>
  );
}
