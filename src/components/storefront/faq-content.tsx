import type { Locale } from "@/i18n/routing";
import { getPublishedFaqs } from "@/lib/faq";

const copy: Record<Locale, {
  eyebrow: string;
  title: string;
  description: string;
  empty: string;
}> = {
  zh: {
    eyebrow: "FAQ",
    title: "常見問題",
    description: "查找關於產品、訂單、付款、配送和售後支援的常見問題解答。",
    empty: "暫無 FAQ。"
  },
  en: {
    eyebrow: "FAQ",
    title: "Frequently Asked Questions",
    description: "Find answers to common questions about products, orders, payments, shipping, and support.",
    empty: "No FAQs found."
  },
  es: {
    eyebrow: "FAQ",
    title: "Preguntas frecuentes",
    description: "Encuentra respuestas sobre productos, pedidos, pagos, envíos y soporte.",
    empty: "No se encontraron preguntas frecuentes."
  },
  fr: {
    eyebrow: "FAQ",
    title: "Questions fréquentes",
    description: "Trouvez des réponses sur les produits, commandes, paiements, livraisons et l’assistance.",
    empty: "Aucune FAQ trouvée."
  },
  ru: {
    eyebrow: "FAQ",
    title: "Часто задаваемые вопросы",
    description: "Ответы на вопросы о товарах, заказах, оплате, доставке и поддержке.",
    empty: "FAQ пока нет."
  },
  ar: {
    eyebrow: "FAQ",
    title: "الأسئلة الشائعة",
    description: "اعثر على إجابات حول المنتجات والطلبات والدفع والشحن والدعم.",
    empty: "لا توجد أسئلة شائعة حالياً."
  }
};

export async function FaqContent({ locale }: { locale: Locale }) {
  const text = copy[locale] ?? copy.en;
  const categories = await getPublishedFaqs();
  const faqItems = categories.flatMap((category) => category.items);

  const jsonLd = faqItems.length
    ? {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: faqItems
          .filter((item) => item.question && item.answer)
          .map((item) => ({
            "@type": "Question",
            name: item.question,
            acceptedAnswer: {
              "@type": "Answer",
              text: item.answer
            }
          }))
      }
    : null;

  return (
    <div className="space-y-10 py-10">
      {jsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      ) : null}
      <section className="max-w-3xl space-y-3">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">{text.eyebrow}</p>
        <h1 className="text-4xl font-semibold tracking-tight">{text.title}</h1>
        <p className="text-muted-foreground">{text.description}</p>
      </section>

      {categories.length ? (
        <div className="grid gap-6">
          {categories.map((category) => (
            <section key={category.id} className="rounded-2xl border bg-card p-5 shadow-sm">
              <div className="mb-4">
                <h2 className="text-xl font-semibold">{category.name}</h2>
                {category.description ? (
                  <p className="mt-1 text-sm text-muted-foreground">{category.description}</p>
                ) : null}
              </div>
              <div className="divide-y">
                {category.items.map((item) => (
                  <details key={item.id} className="group py-4">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                      <span>{item.question}</span>
                      <span className="text-xl text-muted-foreground transition group-open:rotate-45">+</span>
                    </summary>
                    <div className="mt-3 space-y-3 whitespace-pre-wrap text-sm leading-7 text-muted-foreground">
                      {item.answer}
                    </div>
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <p className="rounded-md border p-5 text-sm text-muted-foreground">{text.empty}</p>
      )}
    </div>
  );
}

export const faqPageCopy = copy;
