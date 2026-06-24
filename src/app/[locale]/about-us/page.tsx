import { AboutUsContent } from "@/components/storefront/page-content";
import type { Locale } from "@/i18n/routing";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { getAboutPageSettings } from "@/lib/settings/about-settings";

const copy: Record<Locale, { title: string; description: string }> = {
  zh: { title: "關於我們", description: "了解我們的品牌、使命與產品選品理念。" },
  en: { title: "About Us", description: "Learn more about our brand, mission, and product philosophy." },
  es: { title: "Sobre nosotros", description: "Conoce más sobre nuestra marca, misión y selección de productos." },
  fr: { title: "À propos", description: "Découvrez notre marque, notre mission et notre philosophie produit." },
  ru: { title: "О нас", description: "Узнайте больше о нашем бренде, миссии и подходе к товарам." },
  ar: { title: "من نحن", description: "تعرف على علامتنا ورسالتنا وفلسفتنا في اختيار المنتجات." }
};

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const currentLocale = locale as Locale;
  const text = copy[currentLocale] ?? copy.en;
  const settings = await getAboutPageSettings();

  return buildPageMetadata({
    locale: currentLocale,
    path: "/about-us",
    title: settings?.seo.title || text.title,
    description: settings?.seo.description || text.description
  });
}

export default async function LocalizedAboutUsPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return <AboutUsContent locale={locale as Locale} />;
}
