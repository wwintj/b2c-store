import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AddToCartButton } from "@/components/add-to-cart-button";
import { MarkdownRenderer } from "@/components/markdown-renderer";
import { ProductImageGallery } from "@/components/product-image-gallery";
import { JsonLd } from "@/components/seo/json-ld";
import { ProductReviewsSection } from "@/components/storefront/product-reviews-section";
import { StorefrontProductCard } from "@/components/storefront/product-card";
import { Button } from "@/components/ui/button";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import { getActiveProductBySlug, getRelatedActiveProducts } from "@/lib/catalog";
import { sanitizeHtml } from "@/lib/html-sanitize";
import { prisma } from "@/lib/prisma";
import { buildBreadcrumbJsonLd, buildProductJsonLd } from "@/lib/seo/json-ld";
import { handleUrlLifecycleMiss } from "@/lib/seo/url-lifecycle-navigation";
import { getSeoSiteDefaults } from "@/lib/seo/metadata";
import { visibleProductDetailSections } from "@/lib/product-detail-sections";
import { getCartSettings } from "@/lib/settings/cart-settings";
import { getGoogleIntegrationsSettings } from "@/lib/settings/google-integrations-settings";

const htmlContentClassName =
  "product-html-content prose prose-sm max-w-none overflow-x-auto text-muted-foreground [&_figcaption]:mt-2 [&_figcaption]:text-center [&_figcaption]:text-xs [&_figure]:my-4 [&_img]:mx-auto [&_img]:h-auto [&_img]:max-w-full [&_table]:my-4 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:px-3 [&_td]:py-2 [&_th]:border [&_th]:px-3 [&_th]:py-2";

export async function ProductDetailContent({
  locale = "zh",
  slug
}: {
  locale?: Locale;
  slug: string;
}) {
  const [product, cartSettings, googleSettings, seoDefaults, productsT, detailT, commonT] = await Promise.all([
    getActiveProductBySlug(slug, locale),
    getCartSettings(),
    getGoogleIntegrationsSettings(),
    getSeoSiteDefaults(),
    getTranslations({ locale, namespace: "products" }),
    getTranslations({ locale, namespace: "productDetail" }),
    getTranslations({ locale, namespace: "common" })
  ]);

  if (!product) {
    await handleUrlLifecycleMiss(localePathFor(`/products/${slug}`, locale));
    notFound();
  }
  const [approvedReviews, relatedProducts] = await Promise.all([prisma.productReview.findMany({
    where: {
      productId: product.id,
      status: "approved"
    },
    select: {
      rating: true,
      title: true,
      content: true,
      name: true,
      createdAt: true,
      isVerifiedPurchase: true
    },
    orderBy: {
      createdAt: "desc"
    }
  }), getRelatedActiveProducts(product.id, product.categoryId, locale, 4)]);
  const cartPath = localePathFor("/cart", locale);
  const isOutOfStock = product.inventoryStatus === "out_of_stock";
  const isBackorder = product.inventoryStatus === "backorder";
  const detailSections = visibleProductDetailSections(product.detailSections);
  const productType = normalizeProductType(product.type);
  const contactHref = productContactHref(locale, product.slug, product.title);
  const inquiryHref = localizedInquiryHref(detailSections.inquiry.buttonLink, locale, product.slug, product.title);
  const inquiryButtonText = detailSections.inquiry.enabled && detailSections.inquiry.buttonText ? detailSections.inquiry.buttonText : primaryInquiryLabel(productType, detailT);
  const inquiryTitle = detailSections.inquiry.enabled && detailSections.inquiry.title ? detailSections.inquiry.title : detailT("stillHaveQuestions");
  const inquiryDescription = detailSections.inquiry.enabled && detailSections.inquiry.description ? detailSections.inquiry.description : detailT("stillHaveQuestionsDescription");
  const contactButtonText = productType === "SERVICE" ? detailT("contactAboutService") : detailT("contactAboutProduct");
  const trustContent = productTrustContent(productType, cartSettings.enabled, detailT);
  const structuredDataMode =
    googleSettings.productStructuredData.mode === "auto"
      ? cartSettings.enabled
        ? "ecommerce"
        : "inquiry"
      : googleSettings.productStructuredData.mode;
  const includeProductJsonLd = googleSettings.productStructuredData.enableProductJsonLd;
  const includeOffers = includeProductJsonLd && structuredDataMode === "ecommerce" && cartSettings.enabled && Boolean(product.price && product.currency);
  const productCardLabels = { price: productsT("price"), addToCart: productsT("addToCart"), addedToCart: productsT("addedToCart"), addToCartFailed: productsT("addToCartFailed"), notEnoughStock: productsT("notEnoughStock"), viewCart: productsT("viewCart"), outOfStock: productsT("outOfStock"), lowStock: productsT("lowStock"), backorderAvailable: productsT("backorderAvailable") };
  const stockLabel =
    product.inventoryStatus === "out_of_stock"
      ? productsT("outOfStock")
      : product.inventoryStatus === "low_stock"
        ? productsT("lowStock")
        : product.inventoryStatus === "backorder"
          ? productsT("backorderAvailable")
          : product.inventoryStatus === "not_tracked"
            ? ""
            : productsT("inStock");
  const productBreadcrumbItems = [
    { name: commonT("home"), path: "/" },
    { name: productsT("title"), path: "/products" },
    { name: product.title, path: `/products/${product.slug}` }
  ];
  const jsonLd = [
    includeProductJsonLd
      ? buildProductJsonLd({
          product,
          reviews: approvedReviews,
          locale,
          siteName: seoDefaults.siteName,
          siteUrl: seoDefaults.siteUrl,
          includeOffers
        })
      : undefined,
    buildBreadcrumbJsonLd({
      locale,
      siteUrl: seoDefaults.siteUrl,
      items: productBreadcrumbItems
    })
  ];

  return (
    <article className="space-y-10 py-10">
      <JsonLd data={jsonLd} />
      <Button asChild variant="outline" size="sm">
        <Link href={localePathFor("/products", locale)}>{detailT("backToProducts")}</Link>
      </Button>

      <section className="grid items-start gap-8 lg:grid-cols-[minmax(0,720px)_minmax(360px,1fr)]">
        <div className="min-w-0">
          <ProductImageGallery images={product.images} title={product.title} priority />
        </div>

        <div className="min-w-0 space-y-6">
          <nav className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Link href={localePathFor("/", locale)} className="hover:text-foreground">
              {productsT("home")}
            </Link>
            <span>/</span>
            {product.categorySlug ? (
              <Link
                href={`${localePathFor("/products", locale)}?category=${encodeURIComponent(product.categorySlug)}`}
                className="hover:text-foreground"
              >
                {product.categoryName || productsT("title")}
              </Link>
            ) : (
              <Link href={localePathFor("/products", locale)} className="hover:text-foreground">
                {productsT("title")}
              </Link>
            )}
            <span>/</span>
            <span className="text-foreground">{product.title}</span>
          </nav>

          <div>
            <p className="text-sm uppercase tracking-wide text-muted-foreground">
              {product.categoryName || product.type.toLowerCase()}
            </p>
            <h1 className="mt-2 break-words text-3xl font-semibold">{product.title}</h1>
          </div>

          {product.shortDescription ? (
            <div
              className={htmlContentClassName}
              dangerouslySetInnerHTML={{ __html: sanitizeHtml(product.shortDescription) }}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              {productsT("summaryPending")}
            </p>
          )}

          {cartSettings.enabled ? (
            <div className="space-y-3">
              <AddToCartButton
                productId={product.id}
                label={detailT("addToCart")}
                successLabel={productsT("addedToCart")}
                errorLabel={productsT("addToCartFailed")}
                stockErrorLabel={productsT("notEnoughStock")}
                viewCartLabel={productsT("viewCart")}
                cartHref={cartPath}
                quantityLabel={detailT("quantity")}
                showQuantity
                disabled={isOutOfStock}
                disabledLabel={productsT("outOfStock")}
                maxQuantity={product.availableStock}
                leadingContent={
                  <div className="shrink-0 whitespace-nowrap">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">
                      {detailT("price")}
                    </p>
                    <p className="text-3xl font-semibold leading-none">{product.price}</p>
                  </div>
                }
                className="w-full space-y-4"
                controlsClassName="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
                inputClassName="h-12"
                buttonClassName="h-14 w-full"
              />
              {stockLabel ? (
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    {detailT("stock")}
                  </p>
                  <p
                    className={`text-sm font-medium ${
                      isOutOfStock
                        ? "text-red-600"
                        : product.inventoryStatus === "low_stock" || isBackorder
                          ? "text-amber-600"
                          : "text-green-700"
                    }`}
                  >
                    {stockLabel}
                  </p>
                  {product.inventoryStatus === "low_stock" ? (
                    <p className="text-xs text-muted-foreground">
                      {productsT("onlyLeft", { count: product.stockQuantity })}
                    </p>
                  ) : null}
                </div>
              ) : null}
              {isBackorder ? (
                <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                  {productsT("backorderNotice")}
                </p>
              ) : null}
              <ProductContactPrompt
                title={detailT("stillHaveQuestions")}
                description={detailT("stillHaveQuestionsDescription")}
                buttonText={contactButtonText}
                href={contactHref}
              />
              <ProductTrustPanel title={trustContent.title} items={trustContent.items} />
            </div>
          ) : (
            <div className="space-y-4">
              <InquiryCta
                title={inquiryTitle}
                description={inquiryDescription}
                buttonText={inquiryButtonText}
                href={inquiryHref}
                visible
              />
              <ProductTrustPanel title={trustContent.title} items={trustContent.items} />
            </div>
          )}
        </div>
      </section>

      {detailSections.highlights.length ? (
        <section className="grid gap-3 rounded-xl border bg-card p-5 sm:grid-cols-2 lg:grid-cols-4">
          {detailSections.highlights.map((item, index) => (
            <div key={`${item.text}-${index}`} className="rounded-lg border bg-muted/20 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary">0{index + 1}</p>
              <p className="mt-2 text-sm font-medium">{item.text}</p>
            </div>
          ))}
        </section>
      ) : null}

      {detailSections.specifications.length ? (
        <section className="space-y-4 rounded-xl border bg-card p-5">
          <h2 className="text-2xl font-semibold">Specifications</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] border-collapse text-sm">
              <tbody>
                {detailSections.specifications.map((item, index) => (
                  <tr key={`${item.name}-${index}`} className="border-b last:border-b-0">
                    <th className="w-1/3 bg-muted/30 px-4 py-3 text-start font-medium">{item.name}</th>
                    <td className="px-4 py-3 text-muted-foreground">{item.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {detailSections.applications.length ? (
        <section className="space-y-4 rounded-xl border bg-card p-5">
          <h2 className="text-2xl font-semibold">Applications</h2>
          <div className="flex flex-wrap gap-2">
            {detailSections.applications.map((item, index) => (
              <span key={`${item.text}-${index}`} className="rounded-full border bg-muted/30 px-3 py-1.5 text-sm text-muted-foreground">
                {item.text}
              </span>
            ))}
          </div>
        </section>
      ) : null}

      {product.description ? <section className="space-y-4 border-t pt-8">
        <h2 className="text-2xl font-semibold">{detailT("details")}</h2>
        <MarkdownRenderer content={product.description} allowLegacyHtml className="text-base text-muted-foreground" />
      </section> : null}

      {detailSections.faqs.length ? (
        <section className="space-y-4 rounded-xl border bg-card p-5">
          <h2 className="text-2xl font-semibold">Product FAQ</h2>
          <div className="space-y-3">
            {detailSections.faqs.map((item, index) => (
              <details key={`${item.question}-${index}`} className="rounded-lg border bg-muted/20">
                <summary className="cursor-pointer px-4 py-3 font-medium">{item.question}</summary>
                <p className="border-t px-4 py-3 text-sm leading-6 text-muted-foreground">{item.answer}</p>
              </details>
            ))}
          </div>
        </section>
      ) : null}

      {product.media.length ? (
        <section className="space-y-2 rounded-md border bg-muted/30 p-4">
          <h2 className="text-sm font-semibold">{productsT("media")}</h2>
          {product.media.map((item) => (
            <a
              key={item.id}
              href={item.url}
              className="block break-all text-sm text-primary hover:underline"
            >
              {item.kind === "video" ? productsT("video") : productsT("attachment")}: {item.fileName}
            </a>
          ))}
        </section>
      ) : null}

      <ProductReviewsSection productId={product.id} locale={locale} />

      {relatedProducts.length ? <section className="space-y-5 border-t pt-8"><h2 className="text-2xl font-semibold">{detailT("relatedProducts")}</h2><div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">{relatedProducts.map((relatedProduct) => <StorefrontProductCard key={relatedProduct.id} product={relatedProduct} locale={locale} cartEnabled={cartSettings.enabled} labels={productCardLabels} />)}</div></section> : null}
    </article>
  );
}

function localizedInquiryHref(href: string, locale: Locale, slug: string, title: string) {
  const cleanHref = href.trim() || "/contact-us";
  if (cleanHref.startsWith("http://") || cleanHref.startsWith("https://")) {
    return cleanHref;
  }

  const [pathname, query = ""] = cleanHref.split("?");
  const params = new URLSearchParams(query);
  if (!params.has("source")) {
    params.set("source", "product");
  }
  if (!params.has("product")) {
    params.set("product", slug);
  }
  if (!params.has("title")) {
    params.set("title", title);
  }

  return `${localePathFor(pathname || "/contact-us", locale)}?${params.toString()}`;
}

function productContactHref(locale: Locale, slug: string, title: string) {
  const params = new URLSearchParams({
    source: "product",
    product: slug,
    title
  });

  return `${localePathFor("/contact-us", locale)}?${params.toString()}`;
}

type StorefrontProductType = "PHYSICAL" | "DIGITAL" | "SERVICE";

function normalizeProductType(type: string): StorefrontProductType {
  if (type === "DIGITAL" || type === "SERVICE") {
    return type;
  }

  return "PHYSICAL";
}

function primaryInquiryLabel(productType: StorefrontProductType, t: Awaited<ReturnType<typeof getTranslations>>) {
  if (productType === "DIGITAL") {
    return t("askAboutDigitalProduct");
  }

  if (productType === "SERVICE") {
    return t("sendServiceInquiry");
  }

  return t("requestQuote");
}

function productTrustContent(
  productType: StorefrontProductType,
  cartEnabled: boolean,
  t: Awaited<ReturnType<typeof getTranslations>>
) {
  if (productType === "DIGITAL") {
    return {
      title: t("digitalProductSupport"),
      items: [
        t("trustDigitalDelivery"),
        t("trustClearUsageInstructions"),
        cartEnabled ? t("trustSecureCheckout") : t("trustPreSaleConsultation")
      ]
    };
  }

  if (productType === "SERVICE") {
    return {
      title: t("serviceSupport"),
      items: [
        t("trustOneOnOneSupport"),
        t("trustFlexibleCommunication"),
        t("trustClearDeliverables")
      ]
    };
  }

  return {
    title: t("physicalProductSupport"),
    items: [
      t("trustCarefullyPackaged"),
      t("trustShippingSupport"),
      t("trustAfterSalesAssistance")
    ]
  };
}

function ProductContactPrompt({
  title,
  description,
  buttonText,
  href
}: {
  title: string;
  description: string;
  buttonText: string;
  href: string;
}) {
  return (
    <section className="rounded-xl border bg-card p-4">
      <div className="space-y-3">
        <div>
          <h2 className="text-base font-semibold">{title}</h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>
        </div>
        <Button asChild variant="outline" className="w-full">
          <Link href={href}>{buttonText}</Link>
        </Button>
      </div>
    </section>
  );
}

function ProductTrustPanel({ title, items }: { title: string; items: string[] }) {
  return (
    <section className="rounded-xl border bg-muted/20 p-4">
      <h2 className="text-sm font-semibold">{title}</h2>
      <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
        {items.map((item) => (
          <li key={item} className="flex gap-2">
            <span className="mt-1 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function InquiryCta({
  title,
  description,
  buttonText,
  href,
  visible,
  compact = false
}: {
  title: string;
  description: string;
  buttonText: string;
  href: string;
  visible: boolean;
  compact?: boolean;
}) {
  if (!visible) return null;

  return (
    <section className={`rounded-xl border bg-muted/30 ${compact ? "p-4" : "p-5"}`}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className={compact ? "font-semibold" : "text-2xl font-semibold"}>{title}</h2>
          {description ? <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p> : null}
        </div>
        <Button asChild className="shrink-0">
          <Link href={href}>{buttonText}</Link>
        </Button>
      </div>
    </section>
  );
}
