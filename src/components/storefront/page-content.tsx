/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { unstable_noStore as noStore } from "next/cache";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { StorefrontShell } from "@/components/storefront-shell";
import { AboutPageTemplate } from "@/components/storefront/about-page-template";
import { BlogShareButtons } from "@/components/blog/blog-share-buttons";
import { EmailSubscriptionForm } from "@/components/email-subscription-form";
import { ContactForm } from "@/components/contact/contact-form";
import { MarkdownRenderer } from "@/components/markdown-renderer";
import { JsonLd } from "@/components/seo/json-ld";
import { Button } from "@/components/ui/button";
import { localePathFor } from "@/i18n/locale-detection";
import { routing, type Locale } from "@/i18n/routing";
import type { ContactProductContext } from "@/lib/contact-product-context";
import {
  formatBlogDate,
  extractBlogTableOfContents,
  getBlogCategoryArchive,
  getRelatedPublishedBlogPosts,
  getBlogTagArchive,
  getNoindexArchivedBlogPostBySlug,
  getPublishedBlogPostBySlug,
  getPublishedBlogPosts
} from "@/lib/blog";
import { buildBlogPublicPath } from "@/lib/blog-public-path";
import { getContentStats } from "@/lib/blog-editor";
import { getBlogSettings } from "@/lib/blog-settings";
import type { BlogSettings } from "@/lib/blog-settings-types";
import {
  buildArticleJsonLd,
  buildBreadcrumbJsonLd,
  buildCollectionPageJsonLd,
  buildLocalBusinessJsonLd,
  buildOrganizationJsonLd
} from "@/lib/seo/json-ld";
import { handleUrlLifecycleMiss } from "@/lib/seo/url-lifecycle-navigation";
import { buildLocalizedBlogLifecyclePath } from "@/lib/seo/blog-url-lifecycle";
import { getSeoSiteDefaults } from "@/lib/seo/metadata";
import { shouldNoindexSeoPath } from "@/lib/seo/indexing-policy";
import {
  buildMapUrls,
  getAboutMapSettings,
  getAboutPageSettings,
  getAboutSlug,
  getLocalizedAboutPageSettings,
  hasAboutLocaleContent
} from "@/lib/settings/about-settings";
import { getContactSettings, getLocalizedContactPageSettings } from "@/lib/settings/contact-settings";
import { getEmailSubscriptionSettings, getLocalizedSubscriptionCopy } from "@/lib/settings/email-subscription-settings";

export async function AboutUsContent({ locale = "zh" }: { locale?: Locale }) {
  const [aboutMapSettings, aboutPageSettings, contactSettings, seoDefaults, t, commonT, navT] = await Promise.all([
    getAboutMapSettings(),
    getAboutPageSettings(),
    getContactSettings(),
    getSeoSiteDefaults(),
    getTranslations({ locale, namespace: "about" }),
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "nav" })
  ]);
  const aboutMapAddress = contactSettings.address || aboutMapSettings.address;
  const mapUrls = buildMapUrls({ ...aboutMapSettings, address: aboutMapAddress });
  const localizedAboutPageSettings = aboutPageSettings
    ? getLocalizedAboutPageSettings(aboutPageSettings, locale)
    : null;
  const aboutPath = `/${getAboutSlug(aboutPageSettings, locale)}`;
  const shouldShowMap =
    aboutMapSettings.enabled &&
    Boolean(
      aboutMapAddress ||
      mapUrls.embedUrl ||
      mapUrls.navigationUrl
    );
  const organizationJsonLd = aboutMapAddress
    ? buildLocalBusinessJsonLd({
        siteName: seoDefaults.siteName,
        siteUrl: seoDefaults.siteUrl,
        description: seoDefaults.description,
        logoUrl: seoDefaults.defaultOgImage,
        email: contactSettings.contactEmail,
        phone: contactSettings.phoneNumber
          ? `${contactSettings.phoneCountryCode} ${contactSettings.phoneNumber}`
          : contactSettings.phone,
        address: aboutMapAddress
      })
    : buildOrganizationJsonLd({
        siteName: seoDefaults.siteName,
        siteUrl: seoDefaults.siteUrl,
        description: seoDefaults.description,
        logoUrl: seoDefaults.defaultOgImage
      });
  const aboutIndexable =
    (!aboutPageSettings || hasAboutLocaleContent(aboutPageSettings.locales[locale])) &&
    !shouldNoindexSeoPath(aboutPath, seoDefaults);
  const jsonLd = aboutIndexable ? [
    buildBreadcrumbJsonLd({
      locale,
      siteUrl: seoDefaults.siteUrl,
      items: [
        { name: commonT("home"), path: "/" },
        { name: navT("about"), path: aboutPath }
      ]
    }),
    organizationJsonLd
  ] : [];

  return (
    <StorefrontShell locale={locale}>
      <JsonLd data={jsonLd} />
      <main className="space-y-10 py-12">
        {localizedAboutPageSettings ? (
          <AboutPageTemplate settings={localizedAboutPageSettings} locale={locale} />
        ) : (
          <>
            <section className="max-w-3xl space-y-4">
              <p className="text-sm uppercase tracking-wide text-muted-foreground">{t("eyebrow")}</p>
              <h1 className="text-4xl font-semibold">{t("title")}</h1>
              <p className="text-muted-foreground">{t("description")}</p>
            </section>

            <section className="grid gap-5 md:grid-cols-3">
              {[
                [t("missionTitle"), t("missionDescription")],
                [t("customersTitle"), t("customersDescription")],
                [t("qualityTitle"), t("qualityDescription")]
              ].map(([title, description]) => (
                <article key={title} className="rounded-md border bg-card p-5">
                  <h2 className="font-semibold">{title}</h2>
                  <p className="mt-2 text-sm text-muted-foreground">{description}</p>
                </article>
              ))}
            </section>

            <section className="rounded-md border bg-muted/30 p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-xl font-semibold">{t("browseTitle")}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{t("browseDescription")}</p>
                </div>
                <Button asChild>
                  <Link href={localePathFor("/products", locale)}>{t("browseButton")}</Link>
                </Button>
              </div>
            </section>
          </>
        )}

        {shouldShowMap ? (
          <section className="space-y-4 rounded-md border bg-card p-6">
            <div className="space-y-2">
              <h2 className="text-2xl font-semibold">{aboutMapSettings.title}</h2>
              {aboutMapSettings.description ? (
                <p className="text-muted-foreground">{aboutMapSettings.description}</p>
              ) : null}
              {aboutMapAddress ? (
                <p className="text-sm text-muted-foreground">{aboutMapAddress}</p>
              ) : null}
            </div>
            {mapUrls.embedUrl ? (
              <div className="overflow-hidden rounded-md border">
                <iframe
                  src={mapUrls.embedUrl}
                  title={aboutMapSettings.title}
                  className="h-[320px] w-full md:h-[380px]"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            ) : (
              <div className="rounded-md border bg-muted/30 p-6">
                <p className="text-sm text-muted-foreground">
                  {t("mapProviderNote", { provider: mapUrls.providerLabel })}
                </p>
              </div>
            )}
            <div className="flex flex-wrap gap-3">
              {mapUrls.navigationUrl ? (
                <>
                  <Button asChild>
                    <a href={mapUrls.navigationUrl} target="_blank" rel="noopener noreferrer">
                      {t("openMap")}
                    </a>
                  </Button>
                  <Button asChild variant="outline">
                    <a href={mapUrls.navigationUrl} target="_blank" rel="noopener noreferrer">
                      {t("navigate")}
                    </a>
                  </Button>
                </>
              ) : null}
            </div>
          </section>
        ) : null}
      </main>
    </StorefrontShell>
  );
}

export async function ContactUsContent({
  locale = "zh",
  productContext = null
}: {
  locale?: Locale;
  productContext?: ContactProductContext | null;
}) {
  const [settings, aboutMapSettings, seoDefaults, t, aboutT, commonT, navT] = await Promise.all([
    getContactSettings(),
    getAboutMapSettings(),
    getSeoSiteDefaults(),
    getTranslations({ locale, namespace: "contact" }),
    getTranslations({ locale, namespace: "about" }),
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "nav" })
  ]);
  if (!settings.page.enabled) notFound();
  const pageCopy = getLocalizedContactPageSettings(settings, locale);
  const mapAddress = settings.address || aboutMapSettings.address;
  const mapUrls = buildMapUrls({ ...aboutMapSettings, address: mapAddress });
  const shouldShowMap = settings.page.mapEnabled && Boolean(mapAddress || mapUrls.embedUrl || mapUrls.navigationUrl);
  const contactItems = [
    { label: t("companyName"), value: settings.companyName },
    { label: t("email"), value: settings.contactEmail },
    { label: t("phone"), value: settings.phoneNumber ? `${settings.phoneCountryCode} ${settings.phoneNumber}` : settings.phone },
    { label: "WhatsApp", value: settings.whatsappNumber ? `${settings.whatsappCountryCode} ${settings.whatsappNumber}` : settings.whatsapp },
    { label: t("wechat"), value: settings.wechatId || settings.wechat },
    { label: t("address"), value: settings.address },
    { label: t("businessHours"), value: settings.businessHours }
  ].filter((item) => item.value);
  const contactPhone = settings.phoneNumber
    ? `${settings.phoneCountryCode} ${settings.phoneNumber}`
    : settings.phone;
  const sourcePath = productContext?.productSlug
    ? localePathFor(`/products/${productContext.productSlug}`, locale)
    : localePathFor("/contact-us", locale);
  const organizationJsonLd = settings.address
    ? buildLocalBusinessJsonLd({
        siteName: settings.companyName || seoDefaults.siteName,
        siteUrl: seoDefaults.siteUrl,
        description: seoDefaults.description,
        logoUrl: seoDefaults.defaultOgImage,
        email: settings.contactEmail,
        phone: contactPhone,
        address: settings.address
      })
    : buildOrganizationJsonLd({
        siteName: seoDefaults.siteName,
        siteUrl: seoDefaults.siteUrl,
        description: seoDefaults.description,
        logoUrl: seoDefaults.defaultOgImage
      });
  const contactIndexable = !shouldNoindexSeoPath("/contact-us", seoDefaults);
  const jsonLd = contactIndexable ? [
    buildBreadcrumbJsonLd({
      locale,
      siteUrl: seoDefaults.siteUrl,
      items: [
        { name: commonT("home"), path: "/" },
        { name: navT("contact"), path: "/contact-us" }
      ]
    }),
    organizationJsonLd
  ] : [];

  return (
    <StorefrontShell locale={locale}>
      <JsonLd data={jsonLd} />
      <main className="space-y-8 py-12">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <section className="min-w-0 space-y-5">
          <div className="space-y-3">
            <p className="text-sm uppercase tracking-wide text-muted-foreground">
              {pageCopy.subtitle || t("title")}
            </p>
            <h1 className="text-4xl font-semibold">{pageCopy.title || t("heading")}</h1>
            {pageCopy.body ? <MarkdownRenderer content={pageCopy.body} className="text-muted-foreground" /> : <p className="text-muted-foreground">{t("description")}</p>}
          </div>
          <div className="space-y-3 rounded-md border bg-card p-5 text-sm">
            {contactItems.length > 0 ? (
              contactItems.map((item) => (
                <p key={item.label}>
                  <span className="font-medium">{item.label}：</span>
                  <span className="whitespace-pre-wrap text-muted-foreground">{item.value}</span>
                </p>
              ))
            ) : (
              <p className="text-muted-foreground">
                {t("notConfigured")}
              </p>
            )}
          </div>
        </section>

        <section className="rounded-md border bg-card p-5">
          <h2 className="text-xl font-semibold">{pageCopy.formTitle || t("sendMessage")}</h2>
          {pageCopy.formDescription ? <p className="mt-2 text-sm text-muted-foreground">{pageCopy.formDescription}</p> : null}
          {settings.page.formEnabled ? (
            <ContactForm locale={locale} productContext={productContext} sourcePath={sourcePath} fields={settings.page.fields} />
          ) : (
            <p className="mt-5 text-sm text-muted-foreground">
              {t("formDisabled")}
            </p>
          )}
        </section>
        </div>
        {shouldShowMap ? <section className="space-y-4 rounded-md border bg-card p-6">
          <div className="space-y-2"><h2 className="text-2xl font-semibold">{pageCopy.mapTitle}</h2>{pageCopy.mapDescription ? <p className="text-muted-foreground">{pageCopy.mapDescription}</p> : null}{mapAddress ? <p className="text-sm text-muted-foreground">{mapAddress}</p> : null}</div>
          {mapUrls.embedUrl ? <div className="overflow-hidden rounded-md border"><iframe src={mapUrls.embedUrl} title={pageCopy.mapTitle} className="h-[320px] w-full md:h-[380px]" loading="lazy" referrerPolicy="no-referrer-when-downgrade" /></div> : null}
          {mapUrls.navigationUrl ? <Button asChild><a href={mapUrls.navigationUrl} target="_blank" rel="noopener noreferrer">{aboutT("openMap")}</a></Button> : null}
        </section> : null}
      </main>
    </StorefrontShell>
  );
}

export type StorefrontBlogPost = Awaited<ReturnType<typeof getPublishedBlogPosts>>[number];

function absoluteSiteUrl(siteUrl: string, path: string) {
  const base = siteUrl.replace(/\/+$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

function BlogTableOfContents({
  headings,
  label,
  className = ""
}: {
  headings: Array<{ id: string; text: string; level: number }>;
  label: string;
  className?: string;
}) {
  if (!headings.length) return null;
  return <nav aria-label={label} className={`rounded-2xl border bg-background p-4 shadow-sm ${className}`}><h2 className="text-sm font-semibold text-foreground">{label}</h2><div className="mt-3 border-t" /><ol className="mt-3 space-y-1 text-sm">{headings.map((heading) => <li key={heading.id}><a href={`#${heading.id}`} className={heading.level === 3 ? "block rounded-md px-2 py-1.5 ps-5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground" : "block rounded-md px-2 py-1.5 font-medium text-foreground transition-colors hover:bg-muted hover:text-primary"}>{heading.text}</a></li>)}</ol></nav>;
}

export function BlogPostGrid({
  posts,
  locale,
  settings,
  emptyLabel,
  readMoreLabel,
  readingTimeLabel,
  variant = "default"
}: {
  posts: StorefrontBlogPost[];
  locale: Locale;
  settings: BlogSettings;
  emptyLabel: string;
  readMoreLabel: string;
  readingTimeLabel: (minutes: number) => string;
  variant?: "default" | "homepage";
}) {
  if (!posts.length) return <p className="rounded-md border bg-muted/30 p-5 text-sm text-muted-foreground">{emptyLabel}</p>;

  return <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
    {posts.map((post) => {
      const postHref = buildBlogPublicPath(locale, post.slug);
      const coverImage = post.coverImageCardUrl || post.coverImageUrl || settings.defaults.defaultCoverImage;
      const Title = variant === "homepage" ? "h3" : "h2";
      return <article key={post.id} className={variant === "homepage" ? "group flex h-full flex-col overflow-hidden rounded-xl border border-border/70 bg-card transition duration-200 focus-within:border-primary/25 focus-within:ring-2 focus-within:ring-ring/40 motion-safe:hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-md" : "flex h-full flex-col overflow-hidden rounded-lg border bg-card transition-colors hover:border-primary/30 hover:shadow-sm"}>
        {settings.listing.showCoverImage && coverImage ? <Link href={postHref} className="block overflow-hidden bg-muted"><img src={coverImage} srcSet={post.coverImageSrcSet} sizes="(min-width: 1280px) 33vw, (min-width: 768px) 50vw, 100vw" loading="lazy" decoding="async" alt={post.title} className={variant === "homepage" ? "aspect-video w-full object-cover transition-transform duration-300 motion-safe:group-hover:scale-[1.02]" : "aspect-video w-full object-cover transition-transform duration-300 hover:scale-[1.02]"} /></Link> : null}
        <div className="flex flex-1 flex-col p-5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {post.categoryName && post.categorySlug ? <Link href={buildBlogPublicPath(locale, `category/${post.categorySlug}`)} className="font-medium uppercase tracking-wide text-primary hover:underline">{post.categoryName}</Link> : null}
            {settings.listing.showPublishedAt ? <span>{formatBlogDate(post.publishedAt, locale)}</span> : null}
            {settings.listing.showReadingTime ? <span>{readingTimeLabel(getContentStats(post.content, locale).minutes)}</span> : null}
          </div>
          <Title className="mt-3 break-words text-xl font-semibold leading-snug"><Link href={postHref} className="transition-colors hover:text-primary">{post.title}</Link></Title>
          {settings.listing.showExcerpt && post.excerpt ? <p className="mt-3 line-clamp-2 text-sm leading-6 text-muted-foreground">{post.excerpt}</p> : null}
          <div className="mt-auto pt-5"><Link href={postHref} className="inline-flex text-sm font-medium text-primary hover:underline">{readMoreLabel} <span aria-hidden="true" className="ms-1">→</span></Link></div>
        </div>
      </article>;
    })}
  </section>;
}

export async function BlogContent({ locale = "zh" }: { locale?: Locale }) {
  noStore();
  const [posts, blogSettings, seoDefaults, t, commonT] = await Promise.all([
    getPublishedBlogPosts(locale),
    getBlogSettings(),
    getSeoSiteDefaults(),
    getTranslations({ locale, namespace: "blog" }),
    getTranslations({ locale, namespace: "common" })
  ]);
  const blogIndexable = !shouldNoindexSeoPath(buildBlogPublicPath(locale), seoDefaults);
  const jsonLd = blogIndexable ? [
    buildBreadcrumbJsonLd({
      locale,
      siteUrl: seoDefaults.siteUrl,
      items: [
        { name: commonT("home"), path: "/" },
        { name: t("title"), path: "/blog" }
      ]
    }),
    buildCollectionPageJsonLd({
      locale,
      siteUrl: seoDefaults.siteUrl,
      path: "/blog",
      name: t("title"),
      description: t("description")
    })
  ] : [];
  const featuredPosts = blogSettings.featuredPosts.enabled
    ? blogSettings.featuredPosts.postIds.map((id) => posts.find((post) => post.id === id)).filter((post): post is StorefrontBlogPost => Boolean(post)).slice(0, blogSettings.featuredPosts.maxItems)
    : [];
  const featuredIds = new Set(featuredPosts.map((post) => post.id));
  const regularPosts = blogSettings.featuredPosts.excludeFromLatest ? posts.filter((post) => !featuredIds.has(post.id)) : posts;
  const introTitle = blogSettings.display.intro.title || t("title");
  const introSubtitle = blogSettings.display.intro.subtitle || t("latestPosts");
  const introDescription = blogSettings.display.intro.description;
  const featuredTitle = blogSettings.featuredPosts.title || t("featuredPosts");

  return (
    <StorefrontShell locale={locale}>
      <JsonLd data={jsonLd} />
      <section className="min-h-[calc(100vh-13rem)] space-y-8 py-12">
        <section className="max-w-3xl">
          {blogSettings.display.showIntro ? <div className="space-y-3"><p className="text-sm uppercase tracking-wide text-muted-foreground">{introSubtitle}</p><h1 className="break-words text-3xl font-semibold sm:text-4xl">{introTitle}</h1>{introDescription ? <p className="text-muted-foreground">{introDescription}</p> : null}</div> : <h1 className="break-words text-3xl font-semibold sm:text-4xl">{t("title")}</h1>}
        </section>

        {featuredPosts.length ? <section className="space-y-5"><h2 className="text-2xl font-semibold">{featuredTitle}</h2><BlogPostGrid posts={featuredPosts} locale={locale} settings={blogSettings} emptyLabel="" readMoreLabel={t("readMore")} readingTimeLabel={(minutes) => t("readingTime", { minutes })} /></section> : null}
        {regularPosts.length || !featuredPosts.length ? <section className="space-y-5">{featuredPosts.length ? <h2 className="text-2xl font-semibold">{t("latestPosts")}</h2> : null}<BlogPostGrid posts={regularPosts} locale={locale} settings={blogSettings} emptyLabel={t("empty")} readMoreLabel={t("readMore")} readingTimeLabel={(minutes) => t("readingTime", { minutes })} /></section> : null}
      </section>
    </StorefrontShell>
  );
}

async function BlogArchiveContent({ slug, locale, kind }: { slug: string; locale: Locale; kind: "category" | "tag" }) {
  noStore();
  const [archive, blogSettings, seoDefaults, t, commonT] = await Promise.all([
    kind === "category" ? getBlogCategoryArchive(slug, locale) : getBlogTagArchive(slug, locale),
    getBlogSettings(),
    getSeoSiteDefaults(),
    getTranslations({ locale, namespace: "blog" }),
    getTranslations({ locale, namespace: "common" })
  ]);
  if (!archive) notFound();
  const label = kind === "category" ? t("categoryLabel") : t("tagLabel");
  const featuredOrder = new Map(blogSettings.featuredPosts.postIds.map((id, index) => [id, index]));
  const archivePosts = blogSettings.featuredPosts.enabled
    ? [...archive.posts].sort((left, right) => (featuredOrder.get(left.id) ?? Number.MAX_SAFE_INTEGER) - (featuredOrder.get(right.id) ?? Number.MAX_SAFE_INTEGER))
    : archive.posts;
  const path = `/blog/${kind}/${archive.slug}`;
  const archiveIndexable =
    archivePosts.length > 0 &&
    !shouldNoindexSeoPath(buildBlogPublicPath(locale, `${kind}/${archive.slug}`), seoDefaults);
  const jsonLd = archiveIndexable ? [
    buildBreadcrumbJsonLd({ locale, siteUrl: seoDefaults.siteUrl, items: [{ name: commonT("home"), path: "/" }, { name: t("title"), path: "/blog" }, { name: archive.name, path }] }),
    buildCollectionPageJsonLd({ locale, siteUrl: seoDefaults.siteUrl, path, name: `${label}: ${archive.name}`, description: archive.description || archive.metaDescription || "" })
  ] : [];

  return <StorefrontShell locale={locale}><JsonLd data={jsonLd} /><section className="min-h-[calc(100vh-13rem)] space-y-8 py-12"><header className="max-w-3xl space-y-3"><p className="break-words text-sm uppercase tracking-wide text-muted-foreground">{label}</p><h1 className="break-words text-3xl font-semibold sm:text-4xl">{archive.name}</h1>{archive.description ? <p className="break-words leading-7 text-muted-foreground">{archive.description}</p> : null}</header><BlogPostGrid posts={archivePosts} locale={locale} settings={blogSettings} emptyLabel={t("archiveEmpty")} readMoreLabel={t("readMore")} readingTimeLabel={(minutes) => t("readingTime", { minutes })} /></section></StorefrontShell>;
}

export function BlogCategoryArchiveContent({ slug, locale = "zh" }: { slug: string; locale?: Locale }) {
  return <BlogArchiveContent slug={slug} locale={locale} kind="category" />;
}

export function BlogTagArchiveContent({ slug, locale = "zh" }: { slug: string; locale?: Locale }) {
  return <BlogArchiveContent slug={slug} locale={locale} kind="tag" />;
}

export async function BlogPostContent({
  slug,
  locale = "zh"
}: {
  slug: string;
  locale?: Locale;
}) {
  noStore();
  await handleUrlLifecycleMiss(buildLocalizedBlogLifecyclePath(locale, slug));

  const [publishedPost, blogSettings, emailSubscriptionSettings, seoDefaults, t, commonT] = await Promise.all([
    getPublishedBlogPostBySlug(slug, locale),
    getBlogSettings(),
    getEmailSubscriptionSettings(),
    getSeoSiteDefaults(),
    getTranslations({ locale, namespace: "blog" }),
    getTranslations({ locale, namespace: "common" })
  ]);
  let post = publishedPost;

  if (!post) {
    post = await getNoindexArchivedBlogPostBySlug(slug, locale);
  }

  if (!post) {
    await handleUrlLifecycleMiss(buildLocalizedBlogLifecyclePath(locale, slug));
    notFound();
  }

  const tableOfContents = blogSettings.display.showTableOfContents
    ? extractBlogTableOfContents(post.content)
    : [];
  const postPath = buildBlogPublicPath(locale, post.slug);
  const postUrl = absoluteSiteUrl(seoDefaults.siteUrl, postPath);
  const shareEnabled = blogSettings.share.enabled && Object.values(blogSettings.share.platforms).some(Boolean);
  const sidebarEnabled = shareEnabled || tableOfContents.length > 0;
  const alternateLocalePaths = Object.fromEntries(
    routing.locales.flatMap((targetLocale) => {
      const localizedSlug = post.localizedSlugs[targetLocale];
      return localizedSlug ? [[targetLocale, buildBlogPublicPath(targetLocale, localizedSlug)]] : [];
    })
  ) as Partial<Record<Locale, string>>;
  const relatedPosts = blogSettings.relatedPosts.enabled
    ? await getRelatedPublishedBlogPosts({
        postId: post.id,
        categoryId: post.categoryId,
        tagIds: post.tags.map((tag) => tag.id),
        locale,
        count: blogSettings.relatedPosts.count,
        showBySameTags: blogSettings.relatedPosts.showBySameTags,
        showBySameCategory: blogSettings.relatedPosts.showBySameCategory
      })
    : [];
  const postIndexable =
    Boolean(publishedPost) &&
    !shouldNoindexSeoPath(postPath, seoDefaults);
  const jsonLd = postIndexable ? [
    buildArticleJsonLd({
      post,
      locale,
      siteName: seoDefaults.siteName,
      siteUrl: seoDefaults.siteUrl,
      logoUrl: seoDefaults.defaultOgImage,
      authorName: blogSettings.defaults.defaultAuthorName,
      defaultImageUrl: seoDefaults.defaultOgImage,
      canonicalPath: postPath
    }),
    buildBreadcrumbJsonLd({
      locale,
      siteUrl: seoDefaults.siteUrl,
      items: [
        { name: commonT("home"), path: "/" },
        { name: t("title"), path: "/blog" },
        { name: post.title, path: postPath }
      ]
    })
  ] : [];

  return (
    <StorefrontShell locale={locale} alternateLocalePaths={alternateLocalePaths}>
      <JsonLd data={jsonLd} />
      <article className="min-h-[calc(100vh-13rem)] py-12">
        <div className={sidebarEnabled ? "grid gap-10 lg:grid-cols-[minmax(0,1fr)_280px]" : ""}>
        <div className="min-w-0 max-w-3xl">
          <Button asChild variant="outline" size="sm">
            <Link href={buildBlogPublicPath(locale)}>
              {t("back")}
            </Link>
          </Button>
          <header className="mt-8 space-y-5">
            <h1 className="break-words text-3xl font-semibold leading-tight sm:text-5xl">{post.title}</h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground">
              {post.categoryName && post.categorySlug ? <Link href={buildBlogPublicPath(locale, `category/${post.categorySlug}`)} className="font-medium text-primary hover:underline">{post.categoryName}</Link> : null}
              <span>{formatBlogDate(post.publishedAt, locale)}</span>
              {blogSettings.display.showReadingTime ? <span>{t("readingTime", { minutes: getContentStats(post.content, locale).minutes })}</span> : null}
            </div>
            {post.excerpt ? <p className="text-lg leading-8 text-muted-foreground">{post.excerpt}</p> : null}
            {blogSettings.display.showTags && post.tags.length ? <div className="flex flex-wrap gap-2">{post.tags.map((tag) => <Link key={tag.id} href={buildBlogPublicPath(locale, `tag/${tag.slug}`)} className="max-w-full break-words rounded-full border bg-muted/40 px-3 py-1 text-sm text-muted-foreground hover:border-primary/40 hover:text-primary">{tag.name}</Link>)}</div> : null}
            {shareEnabled ? <section className="rounded-2xl border bg-background p-4 shadow-sm lg:hidden"><h2 className="text-sm font-semibold text-foreground">{t("share")}</h2><BlogShareButtons title={post.title} url={postUrl} platforms={blogSettings.share.platforms} shareLabel={t("share")} copiedLabel={t("copied")} showLabel={false} className="mt-3" /></section> : null}
          </header>
          {post.coverImageUrl || blogSettings.defaults.defaultCoverImage ? (
            <img src={post.coverImageCoverUrl || post.coverImageUrl || blogSettings.defaults.defaultCoverImage} srcSet={post.coverImageSrcSet} sizes="(min-width: 768px) 768px, 100vw" alt={post.title} className="mt-8 max-h-[420px] w-full rounded-md border bg-muted object-cover" />
          ) : null}
          <BlogTableOfContents headings={tableOfContents} label={t("tableOfContents")} className="mt-8 lg:hidden" />
          <MarkdownRenderer content={post.content} className="mt-8 text-base leading-8 text-foreground" />
        </div>
        {sidebarEnabled ? <aside className="hidden lg:block"><div className="sticky top-24 max-h-[calc(100vh-7rem)] space-y-4 overflow-y-auto">{shareEnabled ? <section className="rounded-2xl border bg-background p-4 shadow-sm"><h2 className="text-sm font-semibold text-foreground">{t("share")}</h2><BlogShareButtons title={post.title} url={postUrl} platforms={blogSettings.share.platforms} shareLabel={t("share")} copiedLabel={t("copied")} showLabel={false} compact className="mt-3" /></section> : null}<BlogTableOfContents headings={tableOfContents} label={t("tableOfContents")} /></div></aside> : null}
        </div>
        {emailSubscriptionSettings.enabled && emailSubscriptionSettings.showOnBlogPost ? <div className="mt-12"><EmailSubscriptionForm locale={locale} source="blog_post" sourcePath={buildBlogPublicPath(locale, post.slug)} sourcePostId={post.id} copy={getLocalizedSubscriptionCopy(emailSubscriptionSettings, locale, "blogPost")} variant="blogPost" /></div> : null}
        {relatedPosts.length ? <section className="mt-14 space-y-5"><h2 className="text-2xl font-semibold">{t("relatedPosts")}</h2><BlogPostGrid posts={relatedPosts} locale={locale} settings={blogSettings} emptyLabel="" readMoreLabel={t("readMore")} readingTimeLabel={(minutes) => t("readingTime", { minutes })} /></section> : null}
      </article>
    </StorefrontShell>
  );
}
