/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { unstable_noStore as noStore } from "next/cache";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { StorefrontShell } from "@/components/storefront-shell";
import { AboutPageTemplate } from "@/components/storefront/about-page-template";
import { EmailSubscriptionForm } from "@/components/email-subscription-form";
import { ContactForm } from "@/components/contact/contact-form";
import { JsonLd } from "@/components/seo/json-ld";
import { Button } from "@/components/ui/button";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import {
  formatBlogDate,
  extractBlogTableOfContents,
  getBlogCategoryArchive,
  getRelatedPublishedBlogPosts,
  getBlogTagArchive,
  getPublishedBlogPostBySlug,
  getPublishedBlogPosts,
  renderBlogContentBlocks
} from "@/lib/blog";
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
import { getSeoSiteDefaults } from "@/lib/seo/metadata";
import { buildMapUrls, getAboutMapSettings, getAboutPageSettings, getAboutSlug, getLocalizedAboutPageSettings } from "@/lib/settings/about-settings";
import { getContactSettings } from "@/lib/settings/contact-settings";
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
  const mapUrls = buildMapUrls(aboutMapSettings);
  const localizedAboutPageSettings = aboutPageSettings
    ? getLocalizedAboutPageSettings(aboutPageSettings, locale)
    : null;
  const aboutPath = `/${getAboutSlug(aboutPageSettings, locale)}`;
  const shouldShowMap =
    aboutMapSettings.enabled &&
    Boolean(
      aboutMapSettings.address ||
      mapUrls.embedUrl ||
      mapUrls.navigationUrl
    );
  const jsonLd = [
    buildBreadcrumbJsonLd({
      locale,
      siteUrl: seoDefaults.siteUrl,
      items: [
        { name: commonT("home"), path: "/" },
        { name: navT("about"), path: aboutPath }
      ]
    }),
    buildOrganizationJsonLd({
      siteName: seoDefaults.siteName,
      siteUrl: seoDefaults.siteUrl,
      description: seoDefaults.description,
      logoUrl: seoDefaults.defaultOgImage
    }),
    buildLocalBusinessJsonLd({
      siteName: seoDefaults.siteName,
      siteUrl: seoDefaults.siteUrl,
      description: seoDefaults.description,
      logoUrl: seoDefaults.defaultOgImage,
      email: contactSettings.contactEmail,
      phone: contactSettings.phoneNumber
        ? `${contactSettings.phoneCountryCode} ${contactSettings.phoneNumber}`
        : contactSettings.phone,
      address: aboutMapSettings.address || contactSettings.address
    })
  ];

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
              {aboutMapSettings.address ? (
                <p className="text-sm text-muted-foreground">{aboutMapSettings.address}</p>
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

export async function ContactUsContent({ locale = "zh" }: { locale?: Locale }) {
  const [settings, seoDefaults, t, commonT, navT] = await Promise.all([
    getContactSettings(),
    getSeoSiteDefaults(),
    getTranslations({ locale, namespace: "contact" }),
    getTranslations({ locale, namespace: "common" }),
    getTranslations({ locale, namespace: "nav" })
  ]);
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
  const jsonLd = [
    buildBreadcrumbJsonLd({
      locale,
      siteUrl: seoDefaults.siteUrl,
      items: [
        { name: commonT("home"), path: "/" },
        { name: navT("contact"), path: "/contact-us" }
      ]
    }),
    buildOrganizationJsonLd({
      siteName: seoDefaults.siteName,
      siteUrl: seoDefaults.siteUrl,
      description: seoDefaults.description,
      logoUrl: seoDefaults.defaultOgImage
    }),
    buildLocalBusinessJsonLd({
      siteName: settings.companyName || seoDefaults.siteName,
      siteUrl: seoDefaults.siteUrl,
      description: seoDefaults.description,
      logoUrl: seoDefaults.defaultOgImage,
      email: settings.contactEmail,
      phone: contactPhone,
      address: settings.address
    })
  ];

  return (
    <StorefrontShell locale={locale}>
      <JsonLd data={jsonLd} />
      <main className="grid gap-8 py-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <section className="space-y-5">
          <div className="space-y-3">
            <p className="text-sm uppercase tracking-wide text-muted-foreground">
              {t("title")}
            </p>
            <h1 className="text-4xl font-semibold">{t("heading")}</h1>
            <p className="text-muted-foreground">
              {t("description")}
            </p>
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
          <h2 className="text-xl font-semibold">{t("sendMessage")}</h2>
          {settings.formEnabled ? (
            <ContactForm locale={locale} />
          ) : (
            <p className="mt-5 text-sm text-muted-foreground">
              {t("formDisabled")}
            </p>
          )}
        </section>
      </main>
    </StorefrontShell>
  );
}

export type StorefrontBlogPost = Awaited<ReturnType<typeof getPublishedBlogPosts>>[number];

export function BlogPostGrid({
  posts,
  locale,
  settings,
  emptyLabel,
  readMoreLabel,
  readingTimeLabel
}: {
  posts: StorefrontBlogPost[];
  locale: Locale;
  settings: BlogSettings;
  emptyLabel: string;
  readMoreLabel: string;
  readingTimeLabel: (minutes: number) => string;
}) {
  if (!posts.length) return <p className="rounded-md border bg-muted/30 p-5 text-sm text-muted-foreground">{emptyLabel}</p>;

  return <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
    {posts.map((post) => {
      const postHref = localePathFor(`/blog/${post.slug}`, locale);
      const coverImage = post.coverImageCardUrl || post.coverImageUrl || settings.defaults.defaultCoverImage;
      return <article key={post.id} className="flex h-full flex-col overflow-hidden rounded-md border bg-card">
        {settings.listing.showCoverImage && coverImage ? <Link href={postHref}><img src={coverImage} srcSet={post.coverImageSrcSet} sizes="(min-width: 1280px) 33vw, (min-width: 768px) 50vw, 100vw" loading="lazy" decoding="async" alt={post.title} className="h-48 w-full bg-muted object-cover" /></Link> : null}
        <div className="flex flex-1 flex-col p-5">
          {settings.listing.showPublishedAt ? <p className="text-xs text-muted-foreground">{formatBlogDate(post.publishedAt, locale)}</p> : null}
          {settings.listing.showReadingTime ? <p className="mt-1 text-xs text-muted-foreground">{readingTimeLabel(getContentStats(post.content, locale).minutes)}</p> : null}
          {post.categoryName && post.categorySlug ? <Link href={localePathFor(`/blog/category/${post.categorySlug}`, locale)} className="mt-2 text-xs font-medium uppercase tracking-wide text-primary hover:underline">{post.categoryName}</Link> : null}
          {settings.listing.showTags && post.tags.length ? <div className="mt-2 flex flex-wrap gap-1">{post.tags.slice(0, 3).map((tag) => <Link key={tag.id} href={localePathFor(`/blog/tag/${tag.slug}`, locale)} className="max-w-full break-words rounded-full bg-muted px-2 py-1 text-xs text-muted-foreground hover:bg-primary/10 hover:text-primary">{tag.name}</Link>)}</div> : null}
          <h2 className="mt-2 break-words text-xl font-semibold"><Link href={postHref} className="transition-colors hover:text-primary">{post.title}</Link></h2>
          {settings.listing.showExcerpt && post.excerpt ? <p className="mt-3 line-clamp-3 text-sm leading-6 text-muted-foreground">{post.excerpt}</p> : null}
          <div className="mt-auto pt-5"><Button asChild size="sm" variant="outline"><Link href={postHref}>{readMoreLabel}</Link></Button></div>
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
  const jsonLd = [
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
  ];
  const featuredPosts = blogSettings.featuredPosts.enabled
    ? blogSettings.featuredPosts.postIds.map((id) => posts.find((post) => post.id === id)).filter((post): post is StorefrontBlogPost => Boolean(post))
    : [];
  const featuredIds = new Set(featuredPosts.map((post) => post.id));
  const regularPosts = posts.filter((post) => !featuredIds.has(post.id));

  return (
    <StorefrontShell locale={locale}>
      <JsonLd data={jsonLd} />
      <section className="min-h-[calc(100vh-13rem)] space-y-8 py-12">
        <section className="max-w-3xl space-y-3">
          <p className="text-sm uppercase tracking-wide text-muted-foreground">
            {t("title")}
          </p>
          <h1 className="break-words text-3xl font-semibold sm:text-4xl">{t("heading")}</h1>
          <p className="text-muted-foreground">{t("description")}</p>
        </section>

        {featuredPosts.length ? <section className="space-y-5"><h2 className="text-2xl font-semibold">{t("featuredPosts")}</h2><BlogPostGrid posts={featuredPosts} locale={locale} settings={blogSettings} emptyLabel="" readMoreLabel={t("readMore")} readingTimeLabel={(minutes) => t("readingTime", { minutes })} /></section> : null}
        {regularPosts.length || !featuredPosts.length ? <section className="space-y-5">{featuredPosts.length ? <h2 className="text-2xl font-semibold">{t("latestPosts")}</h2> : null}<BlogPostGrid posts={regularPosts.length || featuredPosts.length ? regularPosts : posts} locale={locale} settings={blogSettings} emptyLabel={t("empty")} readMoreLabel={t("readMore")} readingTimeLabel={(minutes) => t("readingTime", { minutes })} /></section> : null}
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
  const jsonLd = [
    buildBreadcrumbJsonLd({ locale, siteUrl: seoDefaults.siteUrl, items: [{ name: commonT("home"), path: "/" }, { name: t("title"), path: "/blog" }, { name: archive.name, path }] }),
    buildCollectionPageJsonLd({ locale, siteUrl: seoDefaults.siteUrl, path, name: `${label}: ${archive.name}`, description: archive.description || archive.metaDescription || "" })
  ];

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
  const [post, blogSettings, emailSubscriptionSettings, seoDefaults, t, commonT] = await Promise.all([
    getPublishedBlogPostBySlug(slug, locale),
    getBlogSettings(),
    getEmailSubscriptionSettings(),
    getSeoSiteDefaults(),
    getTranslations({ locale, namespace: "blog" }),
    getTranslations({ locale, namespace: "common" })
  ]);

  if (!post) {
    notFound();
  }

  const contentBlocks = renderBlogContentBlocks(post.content, t("imageAlt"));
  const tableOfContents = blogSettings.display.showTableOfContents
    ? extractBlogTableOfContents(post.content)
    : [];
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
  const jsonLd = [
    buildArticleJsonLd({
      post,
      locale,
      siteName: seoDefaults.siteName,
      siteUrl: seoDefaults.siteUrl,
      logoUrl: seoDefaults.defaultOgImage
    }),
    buildBreadcrumbJsonLd({
      locale,
      siteUrl: seoDefaults.siteUrl,
      items: [
        { name: commonT("home"), path: "/" },
        { name: t("title"), path: "/blog" },
        { name: post.title, path: `/blog/${post.slug}` }
      ]
    })
  ];

  return (
    <StorefrontShell locale={locale}>
      <JsonLd data={jsonLd} />
      <article className="min-h-[calc(100vh-13rem)] py-12">
        <div className="min-w-0 max-w-3xl">
          <Button asChild variant="outline" size="sm">
            <Link href={localePathFor("/blog", locale)}>
              {t("back")}
            </Link>
          </Button>
          {post.coverImageUrl || blogSettings.defaults.defaultCoverImage ? (
            <img src={post.coverImageCoverUrl || post.coverImageUrl || blogSettings.defaults.defaultCoverImage} srcSet={post.coverImageSrcSet} sizes="(min-width: 768px) 768px, 100vw" alt={post.title} className="mt-6 max-h-[420px] w-full rounded-md border bg-muted object-cover" />
          ) : null}
          <header className="mt-8 space-y-4">
            <p className="text-sm text-muted-foreground">{formatBlogDate(post.publishedAt, locale)}</p>
            {blogSettings.display.showReadingTime ? <p className="text-sm text-muted-foreground">{t("readingTime", { minutes: getContentStats(post.content, locale).minutes })}</p> : null}
            {post.categoryName && post.categorySlug ? <Link href={localePathFor(`/blog/category/${post.categorySlug}`, locale)} className="text-sm font-medium text-primary hover:underline">{post.categoryName}</Link> : null}
            <h1 className="break-words text-3xl font-semibold leading-tight sm:text-4xl">{post.title}</h1>
            {post.excerpt ? <p className="text-lg leading-8 text-muted-foreground">{post.excerpt}</p> : null}
            {blogSettings.display.showTags && post.tags.length ? <div className="flex flex-wrap gap-2">{post.tags.map((tag) => <Link key={tag.id} href={localePathFor(`/blog/tag/${tag.slug}`, locale)} className="max-w-full break-words rounded-full border bg-muted/40 px-3 py-1 text-sm text-muted-foreground hover:border-primary/40 hover:text-primary">{tag.name}</Link>)}</div> : null}
          </header>
          {tableOfContents.length ? <nav aria-label={t("tableOfContents")} className="mt-8 rounded-md border bg-muted/25 p-4 sm:p-5"><h2 className="font-semibold">{t("tableOfContents")}</h2><ol className="mt-3 space-y-2 text-sm">{tableOfContents.map((heading) => <li key={heading.id} className={heading.level === 3 ? "break-words ps-5 text-muted-foreground" : "break-words font-medium"}><a href={`#${heading.id}`} className="hover:text-primary hover:underline">{heading.text}</a></li>)}</ol></nav> : null}
          <div className="mt-8 space-y-6 break-words text-base leading-8 text-foreground [overflow-wrap:anywhere]">
            {contentBlocks.map((block, index) =>
              block.type === "image" ? (
                <img key={`${block.src}-${index}`} src={block.src} alt={block.alt} className="w-full rounded-md border bg-muted object-contain" />
              ) : block.type === "heading" ? (
                block.level === 2
                  ? <h2 id={block.id} key={`${block.id}-${index}`} className="scroll-mt-24 pt-3 text-2xl font-semibold">{block.text}</h2>
                  : <h3 id={block.id} key={`${block.id}-${index}`} className="scroll-mt-24 pt-2 text-xl font-semibold">{block.text}</h3>
              ) : block.type === "list" ? (
                <ul key={`list-${index}`} className="list-disc space-y-2 ps-6">{block.items.map((item, itemIndex) => <li key={`${item}-${itemIndex}`}>{item}</li>)}</ul>
              ) : (
                <p key={`${block.text}-${index}`} className="whitespace-pre-line">{block.text}</p>
              )
            )}
          </div>
        </div>
        {emailSubscriptionSettings.enabled && emailSubscriptionSettings.showOnBlogPost ? <div className="mt-12"><EmailSubscriptionForm locale={locale} source="blog_post" sourcePath={localePathFor(`/blog/${post.slug}`, locale)} sourcePostId={post.id} copy={getLocalizedSubscriptionCopy(emailSubscriptionSettings, locale, "blogPost")} variant="blogPost" /></div> : null}
        {relatedPosts.length ? <section className="mt-14 space-y-5"><h2 className="text-2xl font-semibold">{t("relatedPosts")}</h2><BlogPostGrid posts={relatedPosts} locale={locale} settings={blogSettings} emptyLabel="" readMoreLabel={t("readMore")} readingTimeLabel={(minutes) => t("readingTime", { minutes })} /></section> : null}
      </article>
    </StorefrontShell>
  );
}
