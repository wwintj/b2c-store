import { getTranslations } from "next-intl/server";
import { ArrowRight, BriefcaseBusiness } from "lucide-react";
import { JsonLd } from "@/components/seo/json-ld";
import { HomepageSectionHeader } from "@/components/storefront/homepage/homepage-section-header";
import { BlogPostGrid } from "@/components/storefront/page-content";
import { StorefrontProductCard } from "@/components/storefront/product-card";
import { StorefrontShell } from "@/components/storefront-shell";
import { EmailSubscriptionForm } from "@/components/email-subscription-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import {
  buildLocalBusinessJsonLd,
  buildOrganizationJsonLd,
  buildWebsiteJsonLd
} from "@/lib/seo/json-ld";
import { buildHomepageMetadata } from "@/lib/seo/homepage-seo";
import { getSeoSiteDefaults } from "@/lib/seo/metadata";
import { getContactSettings } from "@/lib/settings/contact-settings";
import { getActiveProducts } from "@/lib/catalog";
import { getPublishedBlogPosts } from "@/lib/blog";
import { buildBlogPublicPath } from "@/lib/blog-public-path";
import { getBlogSettings } from "@/lib/blog-settings";
import { getCartSettings } from "@/lib/settings/cart-settings";
import {
  getHomepageContentSettings,
  resolveHomepageContentLocale
} from "@/lib/settings/homepage-content-settings";
import { getSiteSettings } from "@/lib/settings/site-settings";
import { getEmailSubscriptionSettings, getLocalizedSubscriptionCopy } from "@/lib/settings/email-subscription-settings";
import { getVisibleSocialMediaLinks } from "@/lib/settings/social-media-settings";

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return buildHomepageMetadata(locale as Locale);
}

export default async function HomePage({
  params
}: {
  params?: Promise<{ locale: string }>;
}) {
  const resolvedParams = params ? await params : null;
  const locale = (resolvedParams?.locale ?? "zh") as Locale;
  const [t, productsT, blogT, seoDefaults, contactSettings, siteSettings, homepageContentSettings, cartSettings, emailSubscriptionSettings, products, blogSettings, blogPosts] = await Promise.all([
    getTranslations({ locale, namespace: "home" }),
    getTranslations({ locale, namespace: "products" }),
    getTranslations({ locale, namespace: "blog" }),
    getSeoSiteDefaults(),
    getContactSettings(),
    getSiteSettings(),
    getHomepageContentSettings(),
    getCartSettings(),
    getEmailSubscriptionSettings(),
    getActiveProducts(24, locale),
    getBlogSettings(),
    getPublishedBlogPosts(locale)
  ]);
  const featuredProducts = products.filter((product) => product.isPinned).slice(0, 4);
  const serviceProducts = products.filter((product) => product.type === "SERVICE" && !featuredProducts.some((featured) => featured.id === product.id)).slice(0, 3);
  const featuredBlogPosts = blogSettings.featuredPosts.enabled
    ? blogSettings.featuredPosts.postIds.map((id) => blogPosts.find((post) => post.id === id)).filter((post): post is (typeof blogPosts)[number] => Boolean(post)).slice(0, 3)
    : [];
  const homeBlogPosts = featuredBlogPosts.length ? featuredBlogPosts : blogPosts.slice(0, 3);
  const productCardLabels = { price: productsT("price"), addToCart: productsT("addToCart"), addedToCart: productsT("addedToCart"), addToCartFailed: productsT("addToCartFailed"), notEnoughStock: productsT("notEnoughStock"), viewCart: productsT("viewCart"), outOfStock: productsT("outOfStock"), lowStock: productsT("lowStock"), backorderAvailable: productsT("backorderAvailable") };
  const homeContent = resolveHomepageContentLocale(homepageContentSettings, locale, {
    heroEyebrow: t("eyebrow"),
    heroTitle: t("title"),
    heroDescription: t("description"),
    browseProductsButton: t("browseProducts"),
    contactButton: t("contactButton"),
    featuredProductsEyebrow: t("featuredProductsEyebrow"),
    featuredProductsTitle: t("featuredProducts"),
    viewAllProductsButton: t("viewAllProducts"),
    blogEyebrow: t("blogEyebrow"),
    featuredBlogTitle: t("featuredBlog"),
    latestBlogTitle: t("latestBlog"),
    viewAllArticlesButton: t("viewAllArticles"),
    servicesEyebrow: t("servicesEyebrow"),
    servicesTitle: t("services"),
    servicesDescription: t("servicesDescription"),
    viewServiceButton: t("viewService"),
    contactCtaTitle: t("contactTitle"),
    contactCtaDescription: t("contactDescription"),
    contactCtaButton: t("contactButton")
  });
  const jsonLd = [
    buildOrganizationJsonLd({
      siteName: seoDefaults.siteName,
      siteUrl: seoDefaults.siteUrl,
      description: seoDefaults.description,
      logoUrl: seoDefaults.defaultOgImage,
      sameAs: getVisibleSocialMediaLinks(siteSettings.footerSettings.socialLinks).map((link) => link.href)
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
      <div className="space-y-16 py-8 sm:space-y-20 sm:py-12 lg:py-16">
      <section className="relative isolate overflow-hidden rounded-2xl border border-primary/10 bg-gradient-to-br from-primary/[0.08] via-background to-muted/40 px-5 py-12 sm:px-10 sm:py-16 lg:rounded-3xl lg:px-14 lg:py-20">
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-28 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 left-1/3 h-64 w-64 rounded-full bg-muted blur-3xl" />
        <div className="relative z-10 max-w-4xl space-y-6">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary sm:text-sm">
            {homeContent.heroEyebrow}
          </p>
          <h1 className="break-words text-4xl font-semibold leading-[1.08] tracking-tight text-foreground sm:text-5xl lg:text-6xl">
            {homeContent.heroTitle}
          </h1>
          <p className="max-w-2xl text-base leading-8 text-muted-foreground sm:text-lg">
            {homeContent.heroDescription}
          </p>
          <div className="flex flex-col gap-3 sm:flex-row"><Button asChild size="lg" className="w-full sm:w-auto"><a href={localePathFor("/products", locale)}>{homeContent.browseProductsButton}</a></Button><Button asChild variant="outline" size="lg" className="w-full sm:w-auto"><a href={localePathFor("/contact-us", locale)}>{homeContent.contactButton}</a></Button></div>
        </div>
      </section>

      {homepageContentSettings.sections.featuredProductsEnabled && featuredProducts.length ? <section className="space-y-6 sm:space-y-8"><HomepageSectionHeader eyebrow={homeContent.featuredProductsEyebrow} title={homeContent.featuredProductsTitle} action={<Button asChild variant="outline" className="w-full sm:w-auto"><a href={localePathFor("/products", locale)}>{homeContent.viewAllProductsButton}</a></Button>} /><div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">{featuredProducts.map((product, index) => <StorefrontProductCard key={product.id} product={product} locale={locale} cartEnabled={cartSettings.enabled} labels={productCardLabels} priority={index === 0} variant="homepage" />)}</div></section> : null}

      {homepageContentSettings.sections.blogEnabled && homeBlogPosts.length ? <section className="space-y-6 rounded-2xl border border-border/70 bg-muted/20 p-5 sm:space-y-8 sm:p-7 lg:p-8"><HomepageSectionHeader eyebrow={homeContent.blogEyebrow} title={featuredBlogPosts.length ? homeContent.featuredBlogTitle : homeContent.latestBlogTitle} action={<Button asChild variant="outline" className="w-full sm:w-auto"><a href={buildBlogPublicPath(locale)}>{homeContent.viewAllArticlesButton}</a></Button>} /><BlogPostGrid posts={homeBlogPosts} locale={locale} settings={blogSettings} emptyLabel="" readMoreLabel={blogT("readMore")} readingTimeLabel={(minutes) => blogT("readingTime", { minutes })} variant="homepage" /></section> : null}

      {homepageContentSettings.sections.servicesEnabled && serviceProducts.length ? <section className="space-y-6 sm:space-y-8"><HomepageSectionHeader eyebrow={homeContent.servicesEyebrow} title={homeContent.servicesTitle} description={homeContent.servicesDescription} /><div className="grid gap-5 md:grid-cols-3">{serviceProducts.map((product) => <Card key={product.id} className="group h-full rounded-xl border-border/70 bg-card shadow-sm transition duration-200 focus-within:border-primary/25 focus-within:ring-2 focus-within:ring-ring/40 motion-safe:hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-md"><CardContent className="flex h-full flex-col p-5 sm:p-6"><div className="mb-5 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary"><BriefcaseBusiness aria-hidden="true" className="h-5 w-5" /></div><h3 className="break-words text-lg font-semibold text-card-foreground">{product.title}</h3>{product.shortDescription ? <p className="mt-3 line-clamp-3 text-sm leading-6 text-muted-foreground">{product.shortDescription}</p> : null}<Button asChild variant="outline" className="mt-6 w-full"><a href={localePathFor(`/products/${product.slug}`, locale)}>{homeContent.viewServiceButton}<ArrowRight aria-hidden="true" className="ms-2 h-4 w-4 rtl:rotate-180" /></a></Button></CardContent></Card>)}</div></section> : null}

      {emailSubscriptionSettings.enabled && emailSubscriptionSettings.showOnHome ? <EmailSubscriptionForm locale={locale} source="home" sourcePath={localePathFor("/", locale)} copy={getLocalizedSubscriptionCopy(emailSubscriptionSettings, locale, "home")} variant="home" /> : null}

      {homepageContentSettings.sections.contactCtaEnabled ? <section className="rounded-2xl border border-foreground/10 bg-foreground px-5 py-10 text-background sm:px-8 lg:px-10"><div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between"><div className="max-w-2xl"><h2 className="break-words text-2xl font-semibold tracking-tight sm:text-3xl">{homeContent.contactCtaTitle}</h2><p className="mt-3 break-words text-sm leading-7 text-background/70 sm:text-base">{homeContent.contactCtaDescription}</p></div><Button asChild variant="secondary" size="lg" className="w-full md:w-auto"><a href={localePathFor("/contact-us", locale)}>{homeContent.contactCtaButton}</a></Button></div></section> : null}
      </div>
    </StorefrontShell>
  );
}
