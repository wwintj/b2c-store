import type { Locale } from "@/i18n/routing";
import { buildPageMetadata } from "@/lib/seo/metadata";
import {
  getAboutIndexableLocalizedPaths,
  getAboutPageSettings,
  getLocalizedAboutPageSettings,
  hasAboutLocaleContent
} from "@/lib/settings/about-settings";

const fallbackCopy: Record<Locale, { title: string; description: string }> = {
  zh: { title: "关于我们", description: "了解我们的品牌、使命与产品选品理念。" },
  en: { title: "About Us", description: "Learn more about our brand, mission, and product philosophy." },
  es: { title: "Sobre nosotros", description: "Conoce más sobre nuestra marca, misión y selección de productos." },
  fr: { title: "À propos", description: "Découvrez notre marque, notre mission et notre philosophie produit." },
  ru: { title: "О нас", description: "Узнайте больше о нашем бренде, миссии и подходе к товарам." },
  ar: { title: "من نحن", description: "تعرف على علامتنا ورسالتنا وفلسفتنا في اختيار المنتجات." }
};

export async function buildAboutPageMetadata(locale: Locale) {
  const settings = await getAboutPageSettings();
  const localized = settings ? getLocalizedAboutPageSettings(settings, locale) : null;
  const fallback = fallbackCopy[locale] || fallbackCopy.en;
  const localizedPaths = getAboutIndexableLocalizedPaths(settings);
  const hasExactLocaleContent = !settings || hasAboutLocaleContent(settings.locales[locale]);
  const seo = localized?.seo;

  return buildPageMetadata({
    locale,
    path: localizedPaths[locale] || "/about-us",
    localizedPaths,
    title: seo?.title || fallback.title,
    description: seo?.description || fallback.description,
    keywords: seo?.focusKeyword ? [seo.focusKeyword] : undefined,
    image: seo?.ogImageUrl || null,
    openGraphTitle: seo?.ogTitle || seo?.title || undefined,
    openGraphDescription: seo?.ogDescription || seo?.description || undefined,
    openGraphImageAlt: seo?.ogImageAlt || undefined,
    twitterTitle: seo?.twitterTitle || seo?.ogTitle || seo?.title || undefined,
    twitterDescription: seo?.twitterDescription || seo?.ogDescription || seo?.description || undefined,
    twitterImage: seo?.twitterImageUrl || seo?.ogImageUrl || null,
    noIndex: !hasExactLocaleContent
  });
}
