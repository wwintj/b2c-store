import { BlogContent } from "@/components/storefront/page-content";
import type { Locale } from "@/i18n/routing";
import { getBlogSeoForLocale, getBlogSettings } from "@/lib/blog-settings";
import { buildPageMetadata } from "@/lib/seo/metadata";

const copy: Record<Locale, { title: string; description: string }> = {
  zh: { title: "部落格", description: "閱讀我們最新的文章、產品筆記與更新內容。" },
  en: { title: "Blog", description: "Read our latest articles, product notes, and updates." },
  es: { title: "Blog", description: "Lee nuestros últimos artículos, notas de producto y novedades." },
  fr: { title: "Blog", description: "Lisez nos derniers articles, notes produits et actualités." },
  ru: { title: "Блог", description: "Читайте наши последние статьи, заметки о товарах и новости." },
  ar: { title: "المدونة", description: "اقرأ أحدث المقالات وملاحظات المنتجات والتحديثات." }
};

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const currentLocale = locale as Locale;
  const text = copy[currentLocale] ?? copy.en;
  const settings = await getBlogSettings();
  const seo = getBlogSeoForLocale(settings, currentLocale);

  return buildPageMetadata({
    locale: currentLocale,
    path: "/blog",
    title: seo.title || text.title,
    description: seo.metaDescription || text.description,
    image: seo.ogImage,
    keywords: seo.focusKeyword ? [seo.focusKeyword] : undefined,
    openGraphTitle: seo.ogTitle || undefined,
    openGraphDescription: seo.ogDescription || undefined
  });
}

export default async function LocalizedBlogPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return <BlogContent locale={locale as Locale} />;
}
