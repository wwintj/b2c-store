import { ContactUsContent } from "@/components/storefront/page-content";
import type { Locale } from "@/i18n/routing";
import { readProductContextFromSearchParams } from "@/lib/contact-product-context";
import { buildPageMetadata } from "@/lib/seo/metadata";

const copy: Record<Locale, { title: string; description: string }> = {
  zh: { title: "聯絡我們", description: "聯絡我們，詢問產品、服務或支援相關問題。" },
  en: { title: "Contact Us", description: "Contact us for product, service, or support inquiries." },
  es: { title: "Contáctanos", description: "Contáctanos para consultas sobre productos, servicios o soporte." },
  fr: { title: "Contactez-nous", description: "Contactez-nous pour toute question sur les produits, services ou l’assistance." },
  ru: { title: "Свяжитесь с нами", description: "Свяжитесь с нами по вопросам товаров, услуг или поддержки." },
  ar: { title: "اتصل بنا", description: "تواصل معنا للاستفسارات حول المنتجات أو الخدمات أو الدعم." }
};

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const currentLocale = locale as Locale;
  const text = copy[currentLocale] ?? copy.en;

  return buildPageMetadata({
    locale: currentLocale,
    path: "/contact-us",
    title: text.title,
    description: text.description
  });
}

export default async function LocalizedContactUsPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  const productContext = readProductContextFromSearchParams(await searchParams);
  return <ContactUsContent locale={locale as Locale} productContext={productContext} />;
}
