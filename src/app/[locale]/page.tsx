import { getTranslations } from "next-intl/server";
import { JsonLd } from "@/components/seo/json-ld";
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
      <div className="space-y-16 py-8 sm:py-12">
      <section className="relative overflow-hidden rounded-2xl border bg-gradient-to-br from-slate-50 via-background to-amber-50 px-5 py-12 sm:px-10 sm:py-16 lg:px-14">
        <div className="relative z-10 max-w-3xl space-y-5">
          <p className="text-sm font-medium uppercase tracking-wide text-primary">
            {homeContent.heroEyebrow}
          </p>
          <h1 className="break-words text-4xl font-semibold leading-tight md:text-5xl">
            {homeContent.heroTitle}
          </h1>
          <p className="max-w-2xl text-lg text-muted-foreground">
            {homeContent.heroDescription}
          </p>
          <div className="flex flex-col gap-3 sm:flex-row"><Button asChild><a href={localePathFor("/products", locale)}>{homeContent.browseProductsButton}</a></Button><Button asChild variant="outline"><a href={localePathFor("/contact-us", locale)}>{homeContent.contactButton}</a></Button></div>
        </div>
      </section>

      {homepageContentSettings.sections.featuredProductsEnabled && featuredProducts.length ? <section className="space-y-6"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm font-medium uppercase tracking-wide text-primary">{homeContent.featuredProductsEyebrow}</p><h2 className="mt-1 text-3xl font-semibold">{homeContent.featuredProductsTitle}</h2></div><Button asChild variant="outline"><a href={localePathFor("/products", locale)}>{homeContent.viewAllProductsButton}</a></Button></div><div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">{featuredProducts.map((product, index) => <StorefrontProductCard key={product.id} product={product} locale={locale} cartEnabled={cartSettings.enabled} labels={productCardLabels} priority={index === 0} />)}</div></section> : null}

      {homepageContentSettings.sections.blogEnabled && homeBlogPosts.length ? <section className="space-y-6"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm font-medium uppercase tracking-wide text-primary">{homeContent.blogEyebrow}</p><h2 className="mt-1 text-3xl font-semibold">{featuredBlogPosts.length ? homeContent.featuredBlogTitle : homeContent.latestBlogTitle}</h2></div><Button asChild variant="outline"><a href={buildBlogPublicPath(locale)}>{homeContent.viewAllArticlesButton}</a></Button></div><BlogPostGrid posts={homeBlogPosts} locale={locale} settings={blogSettings} emptyLabel="" readMoreLabel={blogT("readMore")} readingTimeLabel={(minutes) => blogT("readingTime", { minutes })} /></section> : null}

      {homepageContentSettings.sections.servicesEnabled && serviceProducts.length ? <section className="space-y-6"><div><p className="text-sm font-medium uppercase tracking-wide text-primary">{homeContent.servicesEyebrow}</p><h2 className="mt-1 text-3xl font-semibold">{homeContent.servicesTitle}</h2><p className="mt-2 max-w-2xl text-muted-foreground">{homeContent.servicesDescription}</p></div><div className="grid gap-4 md:grid-cols-3">{serviceProducts.map((product) => <Card key={product.id}><CardContent className="flex h-full flex-col p-5"><h3 className="break-words text-lg font-semibold">{product.title}</h3>{product.shortDescription ? <p className="mt-2 line-clamp-3 text-sm leading-6 text-muted-foreground">{product.shortDescription}</p> : null}<Button asChild variant="outline" className="mt-5 w-full"><a href={localePathFor(`/products/${product.slug}`, locale)}>{homeContent.viewServiceButton}</a></Button></CardContent></Card>)}</div></section> : null}

      {emailSubscriptionSettings.enabled && emailSubscriptionSettings.showOnHome ? <EmailSubscriptionForm locale={locale} source="home" sourcePath={localePathFor("/", locale)} copy={getLocalizedSubscriptionCopy(emailSubscriptionSettings, locale, "home")} variant="home" /> : null}

      {homepageContentSettings.sections.contactCtaEnabled ? <section className="rounded-2xl border bg-slate-950 px-5 py-10 text-white sm:px-10"><div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between"><div className="max-w-2xl"><h2 className="text-3xl font-semibold">{homeContent.contactCtaTitle}</h2><p className="mt-3 text-slate-300">{homeContent.contactCtaDescription}</p></div><Button asChild variant="secondary" size="lg" className="w-full md:w-auto"><a href={localePathFor("/contact-us", locale)}>{homeContent.contactCtaButton}</a></Button></div></section> : null}
      </div>
    </StorefrontShell>
  );
}
