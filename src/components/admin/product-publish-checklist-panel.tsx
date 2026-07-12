"use client";

import { useEffect, useMemo, useState } from "react";
import type { Locale } from "@/i18n/routing";
import {
  buildProductPublishChecklist,
  type ProductPublishChecklistContactReadiness,
  type ProductPublishChecklistImage,
  type ProductPublishChecklistInput,
  type ProductPublishChecklistMedia,
  type ProductPublishChecklistStatus
} from "@/lib/product-publish-checklist";
import {
  defaultProductDetailSections,
  type ProductDetailSections
} from "@/lib/product-detail-sections";

const locales: Locale[] = ["zh", "en", "es", "fr", "ru", "ar"];

type ProductPublishChecklistPanelProps = {
  productId?: string;
  initialProduct: {
    status?: string;
    productType?: string;
    title?: string;
    slug?: string;
    categoryId?: string;
    shortDescription?: string;
    description?: string;
    seoTitle?: string;
    seoDescription?: string;
    seoFocusKeyword?: string;
    seoTags?: string;
    basePrice?: string;
    trackInventory?: boolean;
    stockQuantity?: number;
    allowBackorder?: boolean;
    imageUrl?: string;
    translations?: Partial<Record<Locale, { name?: string | null; shortDescription?: string | null; description?: string | null }>>;
  };
  images: ProductPublishChecklistImage[];
  media: ProductPublishChecklistMedia[];
  initialDetailSections: ProductDetailSections;
  cartEnabled: boolean;
  enabledLocales: Locale[];
  defaultLocale: Locale;
  contactReadiness: ProductPublishChecklistContactReadiness;
};

const statusStyles: Record<ProductPublishChecklistStatus, string> = {
  passed: "border-emerald-200 bg-emerald-50 text-emerald-800",
  warning: "border-amber-200 bg-amber-50 text-amber-800",
  failed: "border-red-200 bg-red-50 text-red-800",
  skipped: "border-slate-200 bg-slate-50 text-slate-600"
};

const statusLabel: Record<ProductPublishChecklistStatus, string> = {
  passed: "通过",
  warning: "注意",
  failed: "阻塞",
  skipped: "跳过"
};

function readString(formData: FormData, name: string, fallback = "") {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : fallback;
}

function readBoolean(formData: FormData, name: string, fallback = false) {
  return formData.has(name) ? true : fallback;
}

function readNumber(formData: FormData, name: string, fallback = 0) {
  const value = Number(readString(formData, name));
  return Number.isFinite(value) ? value : fallback;
}

function parseDetailSections(formData: FormData): ProductDetailSections {
  return {
    highlights: Array.from({ length: 8 }, (_, index) => ({
      enabled: readBoolean(formData, `highlight_${index}_enabled`),
      text: readString(formData, `highlight_${index}_text`)
    })).filter((item) => item.text),
    specifications: Array.from({ length: 20 }, (_, index) => ({
      enabled: readBoolean(formData, `specification_${index}_enabled`),
      name: readString(formData, `specification_${index}_name`),
      value: readString(formData, `specification_${index}_value`)
    })).filter((item) => item.name || item.value),
    applications: Array.from({ length: 8 }, (_, index) => ({
      enabled: readBoolean(formData, `application_${index}_enabled`),
      text: readString(formData, `application_${index}_text`)
    })).filter((item) => item.text),
    faqs: Array.from({ length: 10 }, (_, index) => ({
      enabled: readBoolean(formData, `faq_${index}_enabled`),
      question: readString(formData, `faq_${index}_question`),
      answer: readString(formData, `faq_${index}_answer`)
    })).filter((item) => item.question || item.answer),
    inquiry: {
      enabled: readBoolean(formData, "inquiryEnabled", defaultProductDetailSections.inquiry.enabled),
      title: readString(formData, "inquiryTitle", defaultProductDetailSections.inquiry.title),
      description: readString(formData, "inquiryDescription", defaultProductDetailSections.inquiry.description),
      buttonText: readString(formData, "inquiryButtonText", defaultProductDetailSections.inquiry.buttonText),
      buttonLink: readString(formData, "inquiryButtonLink", defaultProductDetailSections.inquiry.buttonLink),
      showWhatsAppButton: readBoolean(formData, "inquiryShowWhatsAppButton", defaultProductDetailSections.inquiry.showWhatsAppButton),
      showContactButton: readBoolean(formData, "inquiryShowContactButton", defaultProductDetailSections.inquiry.showContactButton)
    }
  };
}

function initialTranslations(initialProduct: ProductPublishChecklistPanelProps["initialProduct"]) {
  return Object.fromEntries(locales.map((locale) => {
    if (locale === "en") {
      return [locale, {
        name: initialProduct.title ?? "",
        shortDescription: initialProduct.shortDescription ?? "",
        description: initialProduct.description ?? ""
      }];
    }

    const translation = initialProduct.translations?.[locale];
    return [locale, {
      name: translation?.name ?? "",
      shortDescription: translation?.shortDescription ?? "",
      description: translation?.description ?? ""
    }];
  })) as ProductPublishChecklistInput["translations"];
}

function buildInitialInput(props: ProductPublishChecklistPanelProps): ProductPublishChecklistInput {
  return {
    productId: props.productId,
    status: props.initialProduct.status ?? "DRAFT",
    productType: props.initialProduct.productType ?? "PHYSICAL",
    title: props.initialProduct.title ?? "",
    slug: props.initialProduct.slug ?? "",
    categoryId: props.initialProduct.categoryId ?? "",
    shortDescription: props.initialProduct.shortDescription ?? "",
    description: props.initialProduct.description ?? "",
    seoTitle: props.initialProduct.seoTitle ?? "",
    seoDescription: props.initialProduct.seoDescription ?? "",
    seoFocusKeyword: props.initialProduct.seoFocusKeyword ?? "",
    seoTags: props.initialProduct.seoTags ?? "",
    basePrice: props.initialProduct.basePrice ?? "0.00",
    trackInventory: props.initialProduct.trackInventory ?? true,
    stockQuantity: props.initialProduct.stockQuantity ?? 0,
    allowBackorder: props.initialProduct.allowBackorder ?? false,
    imageUrl: props.initialProduct.imageUrl ?? "",
    images: props.images,
    media: props.media,
    translations: initialTranslations(props.initialProduct),
    detailSections: props.initialDetailSections,
    enabledLocales: props.enabledLocales,
    defaultLocale: props.defaultLocale,
    cartEnabled: props.cartEnabled,
    contactReadiness: props.contactReadiness
  };
}

function buildInputFromForm(props: ProductPublishChecklistPanelProps, form: HTMLFormElement): ProductPublishChecklistInput {
  const formData = new FormData(form);
  const selectedAttachmentMediaId = readString(formData, "selectedAttachmentMediaId");
  const selectedVideoMediaId = readString(formData, "selectedVideoMediaId");
  const selectedImageMediaId = readString(formData, "selectedImageMediaId");
  const media = [
    ...props.media,
    selectedAttachmentMediaId ? { id: selectedAttachmentMediaId, kind: "attachment" as const } : null,
    selectedVideoMediaId ? { id: selectedVideoMediaId, kind: "video" as const } : null
  ].filter((item): item is ProductPublishChecklistMedia => Boolean(item));
  const imageUrl = readString(formData, "imageUrl", props.initialProduct.imageUrl ?? "");
  const images = selectedImageMediaId && imageUrl
    ? [...props.images, { id: selectedImageMediaId, url: imageUrl, alt: "" }]
    : props.images;

  return {
    productId: props.productId,
    status: readString(formData, "status", props.initialProduct.status ?? "DRAFT"),
    productType: readString(formData, "productType", props.initialProduct.productType ?? "PHYSICAL"),
    title: readString(formData, "title", props.initialProduct.title ?? ""),
    slug: readString(formData, "slug", props.initialProduct.slug ?? ""),
    categoryId: readString(formData, "categoryId", props.initialProduct.categoryId ?? ""),
    shortDescription: readString(formData, "shortDescription", props.initialProduct.shortDescription ?? ""),
    description: readString(formData, "description", props.initialProduct.description ?? ""),
    seoTitle: readString(formData, "seoTitle", props.initialProduct.seoTitle ?? ""),
    seoDescription: readString(formData, "seoDescription", props.initialProduct.seoDescription ?? ""),
    seoFocusKeyword: readString(formData, "seoFocusKeyword", props.initialProduct.seoFocusKeyword ?? ""),
    seoTags: readString(formData, "seoTags", props.initialProduct.seoTags ?? ""),
    basePrice: readString(formData, "basePrice", props.initialProduct.basePrice ?? "0.00"),
    trackInventory: readBoolean(formData, "trackInventory", props.initialProduct.trackInventory ?? true),
    stockQuantity: readNumber(formData, "stockQuantity", props.initialProduct.stockQuantity ?? 0),
    allowBackorder: readBoolean(formData, "allowBackorder", props.initialProduct.allowBackorder ?? false),
    imageUrl,
    images,
    media,
    translations: Object.fromEntries(locales.map((locale) => {
      if (locale === "en") {
        return [locale, {
          name: readString(formData, "title"),
          shortDescription: readString(formData, "shortDescription"),
          description: readString(formData, "description")
        }];
      }
      const prefix = `translation_${locale}_`;
      return [locale, {
        name: readString(formData, `${prefix}name`),
        shortDescription: readString(formData, `${prefix}shortDescription`),
        description: readString(formData, `${prefix}description`)
      }];
    })) as ProductPublishChecklistInput["translations"],
    detailSections: parseDetailSections(formData),
    enabledLocales: props.enabledLocales,
    defaultLocale: props.defaultLocale,
    cartEnabled: props.cartEnabled,
    contactReadiness: props.contactReadiness
  };
}

export function ProductPublishChecklistPanel(props: ProductPublishChecklistPanelProps) {
  const [input, setInput] = useState<ProductPublishChecklistInput>(() => buildInitialInput(props));
  const result = useMemo(() => buildProductPublishChecklist(input), [input]);

  useEffect(() => {
    const form = document.getElementById("product-form");
    if (!(form instanceof HTMLFormElement)) return;

    const update = () => setInput(buildInputFromForm(props, form));
    update();
    form.addEventListener("input", update);
    form.addEventListener("change", update);

    return () => {
      form.removeEventListener("input", update);
      form.removeEventListener("change", update);
    };
  }, [props]);

  const overallClass = result.overallStatus === "ready"
    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
    : result.overallStatus === "needs_attention"
      ? "border-amber-200 bg-amber-50 text-amber-900"
      : "border-red-200 bg-red-50 text-red-900";

  return (
    <section id="publish-checklist" className="scroll-mt-28 rounded-lg border bg-card p-5 shadow-sm" aria-labelledby="product-publish-checklist-title">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Product Publish Checklist</p>
          <h2 id="product-publish-checklist-title" className="mt-1 text-lg font-semibold">发布前检查</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            基于当前表单实时检查；这里只提示发布质量，不会阻止保存。
          </p>
        </div>
        <div className={`rounded-lg border px-4 py-3 text-sm ${overallClass}`}>
          <span className="block text-xs font-medium opacity-80">当前状态</span>
          <strong className="text-base">{result.label}</strong>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-4">
        <SummaryCard label="阻塞项" value={result.summary.blockers} tone="red" />
        <SummaryCard label="建议项" value={result.summary.warnings} tone="amber" />
        <SummaryCard label="已通过" value={result.summary.passed} tone="emerald" />
        <SummaryCard label="已跳过" value={result.summary.skipped} tone="slate" />
      </div>

      <div className="mt-5 grid gap-4 xl:grid-cols-2">
        {result.groups.map((group) => (
          <details key={group.id} className="rounded-md border bg-background" open={["basic", "commerce", "media"].includes(group.id)}>
            <summary className="cursor-pointer px-4 py-3">
              <span className="block font-semibold">{group.title}</span>
              <span className="mt-1 block text-xs text-muted-foreground">{group.description}</span>
            </summary>
            <div className="space-y-2 border-t p-3">
              {group.items.map((entry) => (
                <div key={entry.id} className="rounded-md border bg-card p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <span className="font-medium">{entry.label}</span>
                    <div className="flex items-center gap-2">
                      {entry.targetId ? (
                        <a href={`#${entry.targetId}`} className="rounded-full border px-2 py-0.5 text-xs font-medium text-primary hover:bg-primary/10">
                          去处理
                        </a>
                      ) : null}
                      <span className={`rounded-full border px-2 py-0.5 text-xs font-medium ${statusStyles[entry.status]}`}>
                        {statusLabel[entry.status]}
                      </span>
                    </div>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{entry.details}</p>
                  {entry.suggestion ? <p className="mt-2 text-xs text-amber-700">{entry.suggestion}</p> : null}
                </div>
              ))}
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}

function SummaryCard({ label, value, tone }: { label: string; value: number; tone: "red" | "amber" | "emerald" | "slate" }) {
  const className = {
    red: "border-red-200 bg-red-50 text-red-900",
    amber: "border-amber-200 bg-amber-50 text-amber-900",
    emerald: "border-emerald-200 bg-emerald-50 text-emerald-900",
    slate: "border-slate-200 bg-slate-50 text-slate-700"
  }[tone];

  return (
    <div className={`rounded-md border p-3 ${className}`}>
      <span className="block text-xs font-medium opacity-80">{label}</span>
      <strong className="text-2xl">{value}</strong>
    </div>
  );
}
