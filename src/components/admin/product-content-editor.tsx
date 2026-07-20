"use client";

import { useEffect, useMemo, useState } from "react";
import { MarkdownEditor } from "@/components/admin/blog/markdown-editor";
import {
  ProductAiLocalizationPanel,
  type ProductAiApplyOptions
} from "@/components/admin/product-ai-localization-panel";
import { ProductEditSection } from "@/components/admin/product-edit-section";
import type { Locale } from "@/i18n/routing";
import type { ProductLocalizationDraft } from "@/lib/ai/deepseek-product-localization";
import {
  prepareProductAiLocalizationDraftApplication,
  type ProductAiDraftApplicationResult
} from "@/lib/admin/product-ai-draft-apply";

export type ProductLocalizedEditorValue = {
  name: string;
  shortDescription: string;
  description: string;
  slug: string;
  seoTitle: string;
  metaDescription: string;
  focusKeyword: string;
  seoTags: string;
};

type LocalizedValue = ProductLocalizedEditorValue;

const localeOptions: Array<{ locale: Locale; label: string }> = [
  { locale: "en", label: "English" }, { locale: "zh", label: "中文" }, { locale: "es", label: "Español" },
  { locale: "fr", label: "Français" }, { locale: "ru", label: "Русский" }, { locale: "ar", label: "العربية" }
];

const templateCopy: Record<Locale, {
  intro: string; highlights: string; audience: string; included: string; delivery: string; faq: string; question: string; answer: string;
  service: string; process: string; booking: string; physical: string; parameters: string; usage: string; package: string; shipping: string; aftersales: string;
  support: string; supportUses: string; payment: string; item: string; detail: string;
}> = {
  zh: { intro: "产品简介", highlights: "核心功能", audience: "适合人群", included: "你将获得", delivery: "交付方式", faq: "常见问题", question: "购买后多久可以获取？", answer: "购买确认后即可获取，具体以订单页面显示为准。", service: "服务介绍", process: "服务流程", booking: "预约说明", physical: "产品亮点", parameters: "产品参数", usage: "使用场景", package: "包装清单", shipping: "发货说明", aftersales: "售后说明", support: "感谢你的支持", supportUses: "你的支持将用于", payment: "支付后说明", item: "项目", detail: "说明" },
  en: { intro: "Product overview", highlights: "Key features", audience: "Who it is for", included: "What you receive", delivery: "Delivery", faq: "Frequently asked questions", question: "When will I receive it?", answer: "Access or delivery information will be available after the order is confirmed.", service: "Service overview", process: "Service process", booking: "Booking information", physical: "Product highlights", parameters: "Specifications", usage: "Use cases", package: "In the box", shipping: "Shipping", aftersales: "After-sales support", support: "Thank you for your support", supportUses: "Your support helps with", payment: "After payment", item: "Item", detail: "Details" },
  es: { intro: "Descripción del producto", highlights: "Funciones principales", audience: "Para quién es", included: "Qué recibirás", delivery: "Entrega", faq: "Preguntas frecuentes", question: "¿Cuándo lo recibiré?", answer: "La información de acceso o entrega estará disponible cuando se confirme el pedido.", service: "Descripción del servicio", process: "Proceso del servicio", booking: "Información de reserva", physical: "Aspectos destacados", parameters: "Especificaciones", usage: "Casos de uso", package: "Contenido del paquete", shipping: "Envío", aftersales: "Servicio posventa", support: "Gracias por tu apoyo", supportUses: "Tu apoyo ayuda a", payment: "Después del pago", item: "Elemento", detail: "Detalles" },
  fr: { intro: "Présentation du produit", highlights: "Fonctionnalités clés", audience: "Public concerné", included: "Ce que vous recevrez", delivery: "Livraison", faq: "Questions fréquentes", question: "Quand vais-je le recevoir ?", answer: "Les informations d’accès ou de livraison seront disponibles après confirmation de la commande.", service: "Présentation du service", process: "Déroulement du service", booking: "Informations de réservation", physical: "Points forts", parameters: "Caractéristiques", usage: "Cas d’utilisation", package: "Contenu du colis", shipping: "Expédition", aftersales: "Service après-vente", support: "Merci pour votre soutien", supportUses: "Votre soutien contribue à", payment: "Après le paiement", item: "Élément", detail: "Détails" },
  ru: { intro: "Описание продукта", highlights: "Основные возможности", audience: "Для кого подходит", included: "Что вы получите", delivery: "Получение", faq: "Частые вопросы", question: "Когда я получу заказ?", answer: "Информация о доступе или доставке появится после подтверждения заказа.", service: "Описание услуги", process: "Процесс оказания услуги", booking: "Информация о записи", physical: "Преимущества товара", parameters: "Характеристики", usage: "Сценарии использования", package: "Комплектация", shipping: "Доставка", aftersales: "Поддержка после покупки", support: "Спасибо за поддержку", supportUses: "Ваша поддержка помогает", payment: "После оплаты", item: "Пункт", detail: "Описание" },
  ar: { intro: "نبذة عن المنتج", highlights: "الميزات الرئيسية", audience: "الفئة المناسبة", included: "ما ستحصل عليه", delivery: "طريقة التسليم", faq: "الأسئلة الشائعة", question: "متى سأحصل عليه؟", answer: "ستظهر معلومات الوصول أو التسليم بعد تأكيد الطلب.", service: "نبذة عن الخدمة", process: "خطوات الخدمة", booking: "معلومات الحجز", physical: "مميزات المنتج", parameters: "المواصفات", usage: "حالات الاستخدام", package: "محتويات العبوة", shipping: "الشحن", aftersales: "خدمة ما بعد البيع", support: "شكراً لدعمك", supportUses: "يساهم دعمك في", payment: "بعد الدفع", item: "البند", detail: "التفاصيل" }
};

function productTemplate(locale: Locale, productType: string) {
  const t = templateCopy[locale];
  if (productType === "SERVICE") return `## ${t.service}\n\n${t.intro}.\n\n## ${t.audience}\n\n- ${t.item} 1\n- ${t.item} 2\n\n## ${t.included}\n\n| ${t.item} | ${t.detail} |\n|---|---|\n| ${t.service} | ${t.detail} |\n\n## ${t.process}\n\n1. ${t.item} 1\n2. ${t.item} 2\n3. ${t.item} 3\n\n## ${t.booking}\n\n${t.detail}.\n\n## ${t.faq}\n\n### ${t.question}\n\n${t.answer}`;
  if (productType === "DIGITAL") return `## ${t.intro}\n\n${t.detail}.\n\n## ${t.highlights}\n\n- ${t.item} 1\n- ${t.item} 2\n- ${t.item} 3\n\n## ${t.audience}\n\n- ${t.item} 1\n- ${t.item} 2\n\n## ${t.included}\n\n| ${t.item} | ${t.detail} |\n|---|---|\n| File | ${t.delivery} |\n\n## ${t.delivery}\n\n${t.answer}\n\n## ${t.faq}\n\n### ${t.question}\n\n${t.answer}`;
  if (productType === "SUPPORT") return `## ${t.support}\n\n${t.intro}.\n\n## ${t.supportUses}\n\n- ${t.item} 1\n- ${t.item} 2\n- ${t.item} 3\n\n## ${t.payment}\n\n${t.answer}\n\n## ${t.faq}\n\n### ${t.question}\n\n${t.answer}`;
  return `## ${t.physical}\n\n- ${t.item} 1\n- ${t.item} 2\n- ${t.item} 3\n\n## ${t.parameters}\n\n| ${t.item} | ${t.detail} |\n|---|---|\n| ${t.item} 1 | ${t.detail} |\n\n## ${t.usage}\n\n${t.detail}.\n\n## ${t.package}\n\n- ${t.item} 1\n- ${t.item} 2\n\n## ${t.shipping}\n\n${t.detail}.\n\n## ${t.aftersales}\n\n${t.detail}.`;
}

function faqTemplate(locale: Locale) {
  const t = templateCopy[locale];
  return `## ${t.faq}\n\n### ${t.question}\n\n${t.answer}`;
}

function ProductDescriptionEditor({ name, value, locale, productType, onChange }: { name: string; value: string; locale: Locale; productType: string; onChange: (value: string) => void }) {
  const [templateChoice, setTemplateChoice] = useState<string | null>(null);
  const template = productTemplate(locale, productType);

  function requestTemplate() {
    if (!value.trim()) onChange(template);
    else setTemplateChoice(template);
  }

  return <div className="space-y-3" dir={locale === "ar" ? "rtl" : "ltr"}>
    <div className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/25 p-3 text-sm">
      <span className="me-auto text-muted-foreground">Markdown：标题、列表、表格、引用、链接、图片与代码块</span>
      <button type="button" onClick={requestTemplate} className="rounded-md border bg-background px-3 py-1.5 font-medium hover:bg-muted">插入产品模板</button>
      <button type="button" onClick={() => onChange(`${value.trim()}${value.trim() ? "\n\n" : ""}${faqTemplate(locale)}`)} className="rounded-md border bg-background px-3 py-1.5 font-medium hover:bg-muted">插入 FAQ</button>
    </div>
    {templateChoice ? <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><p>当前详情已有内容，请选择如何插入模板。</p><div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={() => { onChange(templateChoice); setTemplateChoice(null); }} className="rounded-md bg-amber-700 px-3 py-1.5 font-medium text-white">替换当前内容</button><button type="button" onClick={() => { onChange(`${value.trim()}\n\n${templateChoice}`); setTemplateChoice(null); }} className="rounded-md border border-amber-300 bg-white px-3 py-1.5 font-medium">追加到末尾</button><button type="button" onClick={() => setTemplateChoice(null)} className="px-3 py-1.5">取消</button></div></div> : null}
    <MarkdownEditor name={name} value={value} onChange={onChange} placeholder="使用 Markdown 编写完整产品详情，或点击上方按钮插入模板。" allowLegacyHtmlPreview />
  </div>;
}

export function ProductContentEditor({
  initialProductType,
  values,
  defaultOpen = true,
  fieldErrors = {},
  saveRevision = 0,
  onDirty,
  onFieldChange,
  onAiApplied
}: {
  initialProductType: string;
  values: Record<Locale, LocalizedValue>;
  defaultOpen?: boolean;
  fieldErrors?: Record<string, string>;
  saveRevision?: number;
  onDirty?: () => void;
  onFieldChange?: (fieldName: string) => void;
  onAiApplied?: () => void;
}) {
  const [activeLocale, setActiveLocale] = useState<Locale>("en");
  const [productType, setProductType] = useState(initialProductType);
  const [content, setContent] = useState(values);

  useEffect(() => {
    const form = document.getElementById("product-form");
    const handleChange = (event: Event) => {
      const target = event.target as HTMLSelectElement;
      if (target.name === "productType") setProductType(target.value);
    };
    form?.addEventListener("change", handleChange);
    return () => form?.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    const firstLocalizedError = Object.keys(fieldErrors).find((field) => field === "title" || field.startsWith("translation_"));
    if (!firstLocalizedError || firstLocalizedError === "title") {
      if (fieldErrors.title) setActiveLocale("en");
      return;
    }
    const locale = firstLocalizedError.match(/^translation_(en|zh|es|fr|ru|ar)_/)?.[1] as Locale | undefined;
    if (locale) setActiveLocale(locale);
  }, [fieldErrors]);

  const status = useMemo(() => Object.fromEntries(localeOptions.map(({ locale }) => {
    const value = content[locale];
    return [locale, value.name.trim() && value.description.trim() ? "complete" : value.name.trim() ? "missingDescription" : "missingTitle"];
  })) as Record<Locale, "complete" | "missingDescription" | "missingTitle">, [content]);

  function update(locale: Locale, field: keyof LocalizedValue, value: string) {
    onDirty?.();
    const prefix = `translation_${locale}_`;
    const fieldName = locale === "en" && field === "name"
      ? "title"
      : locale === "en" && (field === "shortDescription" || field === "description")
        ? field
        : `${prefix}${field}`;
    if (fieldName) onFieldChange?.(fieldName);
    setContent((current) => ({ ...current, [locale]: { ...current[locale], [field]: value } }));
  }

  function applyAiDraft(draft: ProductLocalizationDraft, options: ProductAiApplyOptions): ProductAiDraftApplicationResult {
    const result = prepareProductAiLocalizationDraftApplication(content, draft, options);
    if (result.changed) {
      setContent(result.values);
      setActiveLocale("en");
      onAiApplied?.();
    }
    return result;
  }

  return <ProductEditSection
    id="content"
    title="产品内容"
    description={`编辑各语言产品内容、URL Slug 与 SEO 设置。${Object.values(status).filter((item) => item === "complete").length}/6 已完成正文。`}
    defaultOpen={defaultOpen}
  >
      <ProductAiLocalizationPanel values={content} productType={productType} onApply={applyAiDraft} saveRevision={saveRevision} />
      <div className="mb-5 flex gap-1 overflow-x-auto pb-1" role="tablist">{localeOptions.map(({ locale, label }) => {
        const hasSlugError = Boolean(fieldErrors[`translation_${locale}_slug`]);
        const active = activeLocale === locale;
        const className = hasSlugError
          ? active
            ? "whitespace-nowrap rounded-md bg-destructive px-3 py-2 text-sm font-medium text-destructive-foreground"
            : "whitespace-nowrap rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive hover:bg-destructive/15"
          : active
            ? "whitespace-nowrap rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground"
            : "whitespace-nowrap rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-muted";
        return <button key={locale} type="button" role="tab" aria-selected={active} onClick={() => setActiveLocale(locale)} className={className}>{label} {hasSlugError ? "· Slug 冲突" : status[locale] === "complete" ? "✓" : status[locale] === "missingTitle" ? "· 缺标题" : "· 缺详情"}</button>;
      })}</div>
      {localeOptions.map(({ locale, label }) => {
        const value = content[locale];
        const prefix = `translation_${locale}_`;
        const titleError = locale === "en" ? fieldErrors.title : fieldErrors[`${prefix}name`];
        const slugError = fieldErrors[`${prefix}slug`];
        return <div key={locale} role="tabpanel" className={activeLocale === locale ? "space-y-5" : "hidden"} dir={locale === "ar" ? "rtl" : "ltr"}>
          <div><h3 className="font-semibold">{label}</h3><p className="text-sm text-muted-foreground">{status[locale] === "complete" ? "标题与详情描述已填写。" : status[locale] === "missingTitle" ? "请先填写产品标题。" : "建议补充详情描述。"}</p></div>
          <div className="space-y-4 rounded-md border bg-background p-4">
            <div><h4 className="font-medium">产品内容</h4><p className="mt-1 text-xs text-muted-foreground">标题、短描述与 Markdown 详情属于当前语言。</p></div>
          <label className="block space-y-2 text-sm"><span className="font-medium">产品标题{locale === "en" ? " *" : ""}</span><input name={locale === "en" ? "title" : `${prefix}name`} value={value.name} onChange={(event) => update(locale, "name", event.target.value)} aria-invalid={Boolean(titleError)} aria-describedby={titleError ? `product-${locale}-title-error` : undefined} className={`h-11 w-full rounded-md border bg-background px-3 text-lg ${titleError ? "border-destructive ring-1 ring-destructive" : ""}`} />{titleError ? <span id={`product-${locale}-title-error`} className="block text-xs text-destructive">{titleError}</span> : null}</label>
          <label className="block space-y-2 text-sm"><span className="font-medium">短描述</span><textarea name={locale === "en" ? "shortDescription" : `${prefix}shortDescription`} value={value.shortDescription} onChange={(event) => update(locale, "shortDescription", event.target.value)} rows={3} className="w-full rounded-md border bg-background px-3 py-2" /></label>
          <div className="space-y-2 text-sm"><span className="font-medium">产品详情描述</span><ProductDescriptionEditor name={locale === "en" ? "description" : `${prefix}description`} value={value.description} locale={locale} productType={productType} onChange={(nextValue) => update(locale, "description", nextValue)} /></div>
          </div>
          <div className="space-y-4 rounded-md border bg-muted/15 p-4" dir={locale === "ar" ? "rtl" : "ltr"}>
            <div><h4 className="font-medium">当前语言 SEO 设置</h4><p className="mt-1 text-xs text-muted-foreground">Slug 最多 191 字符；SEO Title 建议 30–60 字符；Meta Description 建议 70–160 字符。</p></div>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="block space-y-2 text-sm md:col-span-2"><span className="font-medium">URL Slug{locale === "en" || value.name.trim() ? " *" : ""}</span><input name={`${prefix}slug`} value={value.slug} onChange={(event) => update(locale, "slug", event.target.value)} dir="ltr" maxLength={191} aria-invalid={Boolean(slugError)} aria-describedby={slugError ? `product-${locale}-slug-error` : undefined} className={`h-10 w-full rounded-md border bg-background px-3 font-mono ${slugError ? "border-destructive ring-1 ring-destructive" : ""}`} />{slugError ? <span id={`product-${locale}-slug-error`} className="block text-xs text-destructive">{slugError}</span> : null}<span className="block text-xs text-muted-foreground">只允许 a-z、0-9 和单个短横线；中文、俄语、阿拉伯语请使用自然拉丁转写。</span></label>
              <label className="block space-y-2 text-sm"><span className="font-medium">SEO Title</span><input name={`${prefix}seoTitle`} value={value.seoTitle} onChange={(event) => update(locale, "seoTitle", event.target.value)} className="h-10 w-full rounded-md border bg-background px-3" /></label>
              <label className="block space-y-2 text-sm"><span className="font-medium">Focus Keyword</span><input name={`${prefix}focusKeyword`} value={value.focusKeyword} onChange={(event) => update(locale, "focusKeyword", event.target.value)} className="h-10 w-full rounded-md border bg-background px-3" /></label>
              <label className="block space-y-2 text-sm md:col-span-2"><span className="font-medium">Meta Description</span><textarea name={`${prefix}metaDescription`} value={value.metaDescription} onChange={(event) => update(locale, "metaDescription", event.target.value)} rows={3} className="w-full rounded-md border bg-background px-3 py-2" /></label>
              <label className="block space-y-2 text-sm md:col-span-2"><span className="font-medium">SEO Tags</span><input name={`${prefix}seoTags`} value={value.seoTags} onChange={(event) => update(locale, "seoTags", event.target.value)} placeholder="tag1, tag2" className="h-10 w-full rounded-md border bg-background px-3" /><span className="block text-xs text-muted-foreground">使用逗号分隔，仅用于后台与 SEO 辅助，不输出 meta keywords。</span></label>
            </div>
          </div>
        </div>;
      })}
  </ProductEditSection>;
}
