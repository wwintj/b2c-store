/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { unstable_noStore as noStore } from "next/cache";
import { notFound } from "next/navigation";
import { StorefrontShell } from "@/components/storefront-shell";
import { ContactForm } from "@/components/contact/contact-form";
import { Button } from "@/components/ui/button";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import {
  formatBlogDate,
  getPublishedBlogPostBySlug,
  getPublishedBlogPosts,
  renderBlogContentBlocks
} from "@/lib/blog";
import { buildMapUrls, getAboutMapSettings } from "@/lib/settings/about-settings";
import { getContactSettings } from "@/lib/settings/contact-settings";

export async function AboutUsContent({ locale = "zh" }: { locale?: Locale }) {
  const aboutMapSettings = await getAboutMapSettings();
  const mapUrls = buildMapUrls(aboutMapSettings);
  const shouldShowMap =
    aboutMapSettings.enabled &&
    Boolean(
      aboutMapSettings.address ||
      mapUrls.embedUrl ||
      mapUrls.navigationUrl
    );

  return (
    <StorefrontShell locale={locale}>
      <main className="space-y-10 py-12">
        <section className="max-w-3xl space-y-4">
          <p className="text-sm uppercase tracking-wide text-muted-foreground">
            {locale === "zh" ? "關於我們" : "About Us"}
          </p>
          <h1 className="text-4xl font-semibold">
            {locale === "zh"
              ? "專注於清楚、實用且可信賴的 B2C 產品體驗。"
              : "Focused on clear, practical, and trustworthy B2C product experiences."}
          </h1>
          <p className="text-muted-foreground">
            {locale === "zh"
              ? "B2C Store 是單商戶獨立商城，用於展示實體產品、數位商品與服務型產品。我們目前正在逐步完善產品內容、媒體管理與後台營運工具。"
              : "B2C Store is a single-merchant storefront for physical products, digital goods, and services. We are gradually improving product content, media management, and admin operations."}
          </p>
        </section>

        <section className="grid gap-5 md:grid-cols-3">
          {[
            ["我們的使命", "以穩定的網站體驗呈現產品資訊，讓客戶能清楚了解產品與服務內容。"],
            ["我們服務的客戶", "需要明確產品資料、可靠內容與後續支援的個人或企業客戶。"],
            ["品質與選品理念", "重視產品實用性、資訊透明度與長期可維護性，而不是單純追求大量品項。"]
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
              <h2 className="text-xl font-semibold">
                {locale === "zh" ? "查看目前產品" : "Browse current products"}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {locale === "zh"
                  ? "在後續功能完善前，您可以先瀏覽目前已建立的產品目錄。"
                  : "Before more features arrive, you can browse the current product catalog."}
              </p>
            </div>
            <Button asChild>
              <Link href={localePathFor("/products", locale)}>
                {locale === "zh" ? "瀏覽產品" : "Browse products"}
              </Link>
            </Button>
          </div>
        </section>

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
                  目前使用 {mapUrls.providerLabel} 提供位置資訊。若需內嵌地圖，可在後台填寫地圖嵌入連結。
                </p>
              </div>
            )}
            <div className="flex flex-wrap gap-3">
              {mapUrls.navigationUrl ? (
                <>
                  <Button asChild>
                    <a href={mapUrls.navigationUrl} target="_blank" rel="noopener noreferrer">
                      打開地圖
                    </a>
                  </Button>
                  <Button asChild variant="outline">
                    <a href={mapUrls.navigationUrl} target="_blank" rel="noopener noreferrer">
                      導航到這裡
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
  const settings = await getContactSettings();
  const contactItems = [
    { label: locale === "zh" ? "公司名稱" : "Company", value: settings.companyName },
    { label: locale === "zh" ? "電子郵件" : "Email", value: settings.contactEmail },
    { label: locale === "zh" ? "電話" : "Phone", value: settings.phoneNumber ? `${settings.phoneCountryCode} ${settings.phoneNumber}` : settings.phone },
    { label: "WhatsApp", value: settings.whatsappNumber ? `${settings.whatsappCountryCode} ${settings.whatsappNumber}` : settings.whatsapp },
    { label: locale === "zh" ? "微信" : "WeChat", value: settings.wechatId || settings.wechat },
    { label: locale === "zh" ? "地址" : "Address", value: settings.address },
    { label: locale === "zh" ? "營業時間" : "Business hours", value: settings.businessHours }
  ].filter((item) => item.value);

  return (
    <StorefrontShell locale={locale}>
      <main className="grid gap-8 py-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <section className="space-y-5">
          <div className="space-y-3">
            <p className="text-sm uppercase tracking-wide text-muted-foreground">
              {locale === "zh" ? "聯絡我們" : "Contact Us"}
            </p>
            <h1 className="text-4xl font-semibold">
              {locale === "zh" ? "有問題？歡迎與我們聯絡。" : "Questions? We are here to help."}
            </h1>
            <p className="text-muted-foreground">
              {locale === "zh"
                ? "您可以透過以下聯絡方式與我們取得聯繫，也可以直接提交線上留言，我們會盡快回覆。"
                : "Use the contact details below or send us a message and we will reply as soon as possible."}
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
                {locale === "zh"
                  ? "尚未設定對外聯絡資訊，請稍後再試或由管理員在後台補充。"
                  : "Contact details are not configured yet. Please try again later."}
              </p>
            )}
          </div>
        </section>

        <section className="rounded-md border bg-card p-5">
          <h2 className="text-xl font-semibold">{locale === "zh" ? "傳送訊息" : "Send a message"}</h2>
          {settings.formEnabled ? (
            <ContactForm locale={locale} />
          ) : (
            <p className="mt-5 text-sm text-muted-foreground">
              {locale === "zh"
                ? "當前暫未開放線上留言，請透過頁面上的聯絡方式與我們聯繫。"
                : "Online messages are currently disabled. Please contact us using the details on this page."}
            </p>
          )}
        </section>
      </main>
    </StorefrontShell>
  );
}

export async function BlogContent({ locale = "zh" }: { locale?: Locale }) {
  noStore();
  const posts = await getPublishedBlogPosts();

  return (
    <StorefrontShell locale={locale}>
      <section className="min-h-[calc(100vh-13rem)] space-y-8 py-12">
        <section className="max-w-3xl space-y-3">
          <p className="text-sm uppercase tracking-wide text-muted-foreground">
            {locale === "zh" ? "部落格" : "Blog"}
          </p>
          <h1 className="text-4xl font-semibold">
            {locale === "zh" ? "文章與更新內容" : "Articles and updates"}
          </h1>
          <p className="text-muted-foreground">
            {locale === "zh" ? "查看產品指南、品牌更新與使用說明。" : "Read product guides, brand updates, and usage notes."}
          </p>
        </section>

        {posts.length === 0 ? (
          <p className="rounded-md border bg-muted/30 p-5 text-sm text-muted-foreground">
            {locale === "zh" ? "目前暫無已發布文章，請稍後再回來看看。" : "No published articles yet. Please check back later."}
          </p>
        ) : (
          <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {posts.map((post) => (
              <article key={post.id} className="flex h-full overflow-hidden rounded-md border bg-card">
                <Link href={localePathFor(`/blog/${post.slug}`, locale)} className="flex w-full flex-col">
                  {post.coverImageUrl ? (
                    <img src={post.coverImageUrl} alt={post.title} className="h-48 w-full bg-muted object-cover" />
                  ) : null}
                  <div className="flex flex-1 flex-col p-5">
                    <p className="text-xs text-muted-foreground">{formatBlogDate(post.publishedAt)}</p>
                    <h2 className="mt-2 text-xl font-semibold transition-colors hover:text-primary">{post.title}</h2>
                    {post.excerpt ? (
                      <p className="mt-3 line-clamp-3 text-sm leading-6 text-muted-foreground">{post.excerpt}</p>
                    ) : null}
                    <div className="mt-auto pt-5">
                      <Button asChild size="sm" variant="outline">
                        <span>{locale === "zh" ? "閱讀更多" : "Read more"}</span>
                      </Button>
                    </div>
                  </div>
                </Link>
              </article>
            ))}
          </section>
        )}
      </section>
    </StorefrontShell>
  );
}

export async function BlogPostContent({
  slug,
  locale = "zh"
}: {
  slug: string;
  locale?: Locale;
}) {
  noStore();
  const post = await getPublishedBlogPostBySlug(slug);

  if (!post) {
    notFound();
  }

  const contentBlocks = renderBlogContentBlocks(post.content);

  return (
    <StorefrontShell locale={locale}>
      <article className="min-h-[calc(100vh-13rem)] py-12">
        <div className="max-w-3xl">
          <Button asChild variant="outline" size="sm">
            <Link href={localePathFor("/blog", locale)}>
              {locale === "zh" ? "返回部落格" : "Back to Blog"}
            </Link>
          </Button>
          {post.coverImageUrl ? (
            <img src={post.coverImageUrl} alt={post.title} className="mt-6 max-h-[420px] w-full rounded-md border bg-muted object-cover" />
          ) : null}
          <header className="mt-8 space-y-4">
            <p className="text-sm text-muted-foreground">{formatBlogDate(post.publishedAt)}</p>
            <h1 className="text-4xl font-semibold leading-tight">{post.title}</h1>
            {post.excerpt ? <p className="text-lg leading-8 text-muted-foreground">{post.excerpt}</p> : null}
          </header>
          <div className="mt-8 space-y-6 text-base leading-8 text-foreground">
            {contentBlocks.map((block, index) =>
              block.type === "image" ? (
                <img key={`${block.src}-${index}`} src={block.src} alt={block.alt} className="w-full rounded-md border bg-muted object-contain" />
              ) : (
                <p key={`${block.text}-${index}`} className="whitespace-pre-line">{block.text}</p>
              )
            )}
          </div>
        </div>
      </article>
    </StorefrontShell>
  );
}
