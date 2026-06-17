import { getTranslations } from "next-intl/server";
import { JsonLd } from "@/components/seo/json-ld";
import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import {
  buildLocalBusinessJsonLd,
  buildOrganizationJsonLd,
  buildWebsiteJsonLd
} from "@/lib/seo/json-ld";
import { buildPageMetadata, getSeoSiteDefaults } from "@/lib/seo/metadata";
import { getContactSettings } from "@/lib/settings/contact-settings";
import { getSiteSettings } from "@/lib/settings/site-settings";

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const currentLocale = locale as Locale;
  const [settings, defaults] = await Promise.all([getSiteSettings(), getSeoSiteDefaults()]);
  const seo = settings.homeSeoSettings;

  return buildPageMetadata({
    locale: currentLocale,
    path: "/",
    title: seo.title || defaults.homeTitle,
    description: seo.description || defaults.description
  });
}

export default async function HomePage({
  params
}: {
  params?: Promise<{ locale: string }>;
}) {
  const resolvedParams = params ? await params : null;
  const locale = (resolvedParams?.locale ?? "zh") as Locale;
  const [t, seoDefaults, contactSettings, siteSettings] = await Promise.all([
    getTranslations({ locale, namespace: "home" }),
    getSeoSiteDefaults(),
    getContactSettings(),
    getSiteSettings()
  ]);
  const jsonLd = [
    buildOrganizationJsonLd({
      siteName: seoDefaults.siteName,
      siteUrl: seoDefaults.siteUrl,
      description: seoDefaults.description,
      logoUrl: seoDefaults.defaultOgImage,
      sameAs: siteSettings.footerSettings.socialLinks
        .map((link) => link.href)
        .filter((href) => href.startsWith("http://") || href.startsWith("https://"))
    }),
    buildWebsiteJsonLd({
      siteName: seoDefaults.siteName,
      siteUrl: seoDefaults.siteUrl,
      description: seoDefaults.description
    }),
    buildLocalBusinessJsonLd({
      siteName: contactSettings.companyName || seoDefaults.siteName,
      siteUrl: seoDefaults.siteUrl,
      description: seoDefaults.description,
      logoUrl: seoDefaults.defaultOgImage,
      email: contactSettings.contactEmail || siteSettings.footerSettings.contactEmail,
      phone: contactSettings.phoneNumber
        ? `${contactSettings.phoneCountryCode} ${contactSettings.phoneNumber}`
        : contactSettings.phone || siteSettings.footerSettings.phone,
      address: contactSettings.address || siteSettings.footerSettings.address
    })
  ];

  return (
    <StorefrontShell locale={locale}>
      <JsonLd data={jsonLd} />
      <section className="grid min-h-[calc(100vh-13rem)] gap-8 py-12 md:grid-cols-[1.2fr_0.8fr] md:items-center">
        <div className="space-y-5">
          <p className="text-sm font-medium uppercase tracking-wide text-primary">
            {t("eyebrow")}
          </p>
          <h1 className="text-4xl font-semibold leading-tight md:text-5xl">
            {t("title")}
          </h1>
          <p className="max-w-2xl text-lg text-muted-foreground">
            {t("description")}
          </p>
          <Button asChild>
            <a href={localePathFor("/products", locale)}>{t("browseProducts")}</a>
          </Button>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>{t("launchStatus")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>{t("statusCatalog")}</p>
            <p>{t("statusPayments")}</p>
            <p>{t("statusAdmin")}</p>
          </CardContent>
        </Card>
      </section>
    </StorefrontShell>
  );
}
