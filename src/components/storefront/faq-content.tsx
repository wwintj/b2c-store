import { FaqBrowser, type FaqPageText } from "@/components/storefront/faq-browser";
import { JsonLd } from "@/components/seo/json-ld";
import type { Locale } from "@/i18n/routing";
import { getLocalizedPublishedFaqs } from "@/lib/faq";
import { buildFaqPageJsonLd } from "@/lib/seo/json-ld";
import { shouldNoindexSeoPath } from "@/lib/seo/indexing-policy";
import { getSeoSiteDefaults } from "@/lib/seo/metadata";

export const faqPageCopy: Record<Locale, FaqPageText> = {
  zh: {
    eyebrow: "FAQ",
    title: "常见问题",
    description: "查找关于产品、订单、付款、配送和售后支持的常见问题解答。",
    searchLabel: "搜索常见问题",
    searchPlaceholder: "输入关键词搜索问题或答案",
    allCategories: "全部",
    clearSearch: "清除搜索",
    resultCount: "共 {count} 条结果",
    noResults: "没有找到匹配的常见问题。",
    empty: "暂无常见问题。",
    uncategorized: "其他问题",
    expand: "展开答案",
    collapse: "收起答案"
  },
  en: {
    eyebrow: "FAQ",
    title: "Frequently Asked Questions",
    description: "Find answers to common questions about products, orders, payments, shipping, and support.",
    searchLabel: "Search FAQs",
    searchPlaceholder: "Search questions or answers",
    allCategories: "All",
    clearSearch: "Clear search",
    resultCount: "{count} results",
    noResults: "No matching questions found.",
    empty: "No FAQs are available yet.",
    uncategorized: "Other questions",
    expand: "Expand answer",
    collapse: "Collapse answer"
  },
  es: {
    eyebrow: "FAQ",
    title: "Preguntas frecuentes",
    description: "Encuentra respuestas sobre productos, pedidos, pagos, envíos y soporte.",
    searchLabel: "Buscar preguntas",
    searchPlaceholder: "Busca en preguntas y respuestas",
    allCategories: "Todas",
    clearSearch: "Borrar búsqueda",
    resultCount: "{count} resultados",
    noResults: "No se encontraron preguntas coincidentes.",
    empty: "Todavía no hay preguntas frecuentes.",
    uncategorized: "Otras preguntas",
    expand: "Mostrar respuesta",
    collapse: "Ocultar respuesta"
  },
  fr: {
    eyebrow: "FAQ",
    title: "Questions fréquentes",
    description: "Trouvez des réponses sur les produits, commandes, paiements, livraisons et l’assistance.",
    searchLabel: "Rechercher dans la FAQ",
    searchPlaceholder: "Rechercher une question ou une réponse",
    allCategories: "Toutes",
    clearSearch: "Effacer la recherche",
    resultCount: "{count} résultats",
    noResults: "Aucune question correspondante.",
    empty: "Aucune question fréquente pour le moment.",
    uncategorized: "Autres questions",
    expand: "Afficher la réponse",
    collapse: "Masquer la réponse"
  },
  ru: {
    eyebrow: "FAQ",
    title: "Часто задаваемые вопросы",
    description: "Ответы на вопросы о товарах, заказах, оплате, доставке и поддержке.",
    searchLabel: "Поиск по вопросам",
    searchPlaceholder: "Поиск в вопросах и ответах",
    allCategories: "Все",
    clearSearch: "Очистить поиск",
    resultCount: "Результатов: {count}",
    noResults: "Подходящих вопросов не найдено.",
    empty: "Часто задаваемых вопросов пока нет.",
    uncategorized: "Другие вопросы",
    expand: "Показать ответ",
    collapse: "Скрыть ответ"
  },
  ar: {
    eyebrow: "FAQ",
    title: "الأسئلة الشائعة",
    description: "اعثر على إجابات حول المنتجات والطلبات والدفع والشحن والدعم.",
    searchLabel: "البحث في الأسئلة الشائعة",
    searchPlaceholder: "ابحث في الأسئلة أو الإجابات",
    allCategories: "الكل",
    clearSearch: "مسح البحث",
    resultCount: "{count} نتيجة",
    noResults: "لم يتم العثور على أسئلة مطابقة.",
    empty: "لا توجد أسئلة شائعة حالياً.",
    uncategorized: "أسئلة أخرى",
    expand: "عرض الإجابة",
    collapse: "إخفاء الإجابة"
  }
};

export async function FaqContent({ locale }: { locale: Locale }) {
  const text = faqPageCopy[locale] ?? faqPageCopy.en;
  const [groups, seoDefaults] = await Promise.all([
    getLocalizedPublishedFaqs(locale, text.uncategorized),
    getSeoSiteDefaults()
  ]);
  const jsonLd = shouldNoindexSeoPath("/faq", seoDefaults)
    ? undefined
    : buildFaqPageJsonLd(groups.flatMap((group) => group.items));

  return (
    <div className="space-y-10 py-10">
      {jsonLd ? <JsonLd data={jsonLd} /> : null}
      <FaqBrowser groups={groups} text={text} rtl={locale === "ar"} />
    </div>
  );
}
