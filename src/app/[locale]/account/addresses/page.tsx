import { noIndexMetadata } from "@/lib/seo/noindex";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { auth } from "@/auth";
import { AddressStatusToast } from "@/components/address-feedback";
import { DeleteAddressButton, SetDefaultAddressButton } from "@/components/address-actions-buttons";
import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import { prisma } from "@/lib/prisma";

export const metadata = noIndexMetadata;

export const dynamic = "force-dynamic";
export const revalidate = 0;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function AddressesPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  const currentLocale = locale as Locale;
  const [t, session] = await Promise.all([
    getTranslations({ locale, namespace: "addresses" }),
    auth()
  ]);
  const addressesPath = localePathFor("/account/addresses", currentLocale);
  const loginPath = `${localePathFor("/login", currentLocale)}?callbackUrl=${encodeURIComponent(addressesPath)}`;
  const status =
    first(query.saved) ? first(query.saved) :
      first(query.deleted) ? "deleted" :
        first(query.error) ? `error:${first(query.error)}` :
          undefined;

  const addresses = session?.user?.id
    ? await prisma.userAddress.findMany({
        where: { userId: session.user.id },
        orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }]
      })
    : [];

  return (
    <StorefrontShell locale={currentLocale}>
      <AddressStatusToast
        status={status}
        messages={{
          "1": t("addressSaved"),
          default: t("defaultAddressSaved"),
          deleted: t("addressDeleted"),
          missing_fields: t("failedToSaveAddress"),
          not_found: t("failedToDeleteAddress"),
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
      ) : (
        <section className="space-y-6 py-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-3xl font-semibold">{t("title")}</h1>
              <p className="mt-2 text-muted-foreground">{t("description")}</p>
            </div>
            <Button asChild>
              <Link href={localePathFor("/account/addresses/new", currentLocale)}>
                {t("addNewAddress")}
              </Link>
            </Button>
          </div>

          {addresses.length ? (
            <div className="grid gap-4 md:grid-cols-2">
              {addresses.map((address) => (
                <article key={address.id} className="rounded-xl border bg-card p-5 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-semibold">
                        {address.label || address.name}
                      </h2>
                      {address.isDefault ? (
                        <span className="mt-2 inline-flex rounded-full bg-green-50 px-2 py-1 text-xs font-medium text-green-700">
                          {t("defaultAddress")}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <div className="mt-4 space-y-1 text-sm text-muted-foreground">
                    <p>{address.name} / {address.phone}</p>
                    <p>{address.country}{address.state ? `, ${address.state}` : ""}</p>
                    <p>{address.city}</p>
                    <p>{address.addressLine1}</p>
                    {address.addressLine2 ? <p>{address.addressLine2}</p> : null}
                    <p>{address.postalCode}</p>
                  </div>
                  <div className="mt-5 flex flex-wrap gap-2">
                    <Button asChild size="sm" variant="outline">
                      <Link href={localePathFor(`/account/addresses/${address.id}`, currentLocale)}>
                        {t("editAddress")}
                      </Link>
                    </Button>
                    {!address.isDefault ? (
                      <SetDefaultAddressButton
                        id={address.id}
                        locale={currentLocale}
                        labels={{
                          setDefault: t("setAsDefault"),
                          saving: t("saving")
                        }}
                      />
                    ) : null}
                    <DeleteAddressButton
                      id={address.id}
                      locale={currentLocale}
                      labels={{
                        delete: t("deleteAddress"),
                        deleting: t("deleting"),
                        deleteConfirm: t("deleteConfirm")
                      }}
                    />
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border bg-muted/30 p-8">
              <h2 className="text-2xl font-semibold">{t("emptyTitle")}</h2>
              <p className="mt-3 text-muted-foreground">{t("emptyDescription")}</p>
              <Button asChild className="mt-5">
                <Link href={localePathFor("/account/addresses/new", currentLocale)}>
                  {t("addNewAddress")}
                </Link>
              </Button>
            </div>
          )}
        </section>
      )}
    </StorefrontShell>
  );
}
