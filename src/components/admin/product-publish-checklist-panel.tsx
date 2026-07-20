"use client";

import { useEffect, useRef, useState } from "react";
import type { Locale } from "@/i18n/routing";
import {
  buildProductPublishChecklist,
  type ProductPublishChecklistItem,
  type ProductPublishChecklistResult,
  type ProductPublishChecklistStatus
} from "@/lib/product-publish-checklist";
import {
  PRODUCT_FORM_VALUES_CHANGED_EVENT,
  buildInitialProductPublishChecklistInput,
  buildProductPublishChecklistInputFromForm,
  type ProductPublishFormInputOptions
} from "@/lib/admin/product-publish-form-input";

type ProductPublishChecklistPanelProps = ProductPublishFormInputOptions & {
  actionBaseHref?: string;
  defaultExpanded?: boolean;
  openRequestRevision?: number;
};

const statusStyles: Record<ProductPublishChecklistStatus, string> = {
  passed: "border-emerald-200 bg-emerald-50 text-emerald-800",
  warning: "border-amber-200 bg-amber-50 text-amber-900",
  failed: "border-red-200 bg-red-50 text-red-800",
  skipped: "border-slate-200 bg-slate-50 text-slate-600"
};

function resultTone(status: ProductPublishChecklistResult["overallStatus"]) {
  if (status === "ready") return "border-emerald-200 bg-emerald-50 text-emerald-900";
  if (status === "needs_attention") return "border-amber-200 bg-amber-50 text-amber-900";
  return "border-red-200 bg-red-50 text-red-900";
}

function itemsFor(result: ProductPublishChecklistResult) {
  const items = result.groups.flatMap((group) => group.items);
  return {
    blockers: items.filter((entry) => entry.status === "failed" && entry.severity === "blocker"),
    suggestions: items.filter((entry) => entry.status === "warning" || (entry.status === "failed" && entry.severity !== "blocker")),
    passed: items.filter((entry) => entry.status === "passed" || entry.status === "skipped")
  };
}

function fieldNameForEntry(entryId: string, defaultLocale: Locale) {
  if (entryId === "basic-title") return defaultLocale === "en" ? "title" : `translation_${defaultLocale}_name`;
  if (entryId === "basic-slug") return `translation_${defaultLocale}_slug`;
  if (entryId === "basic-product-type") return "productType";
  if (entryId === "basic-category") return "categoryId";
  if (entryId === "commerce-price-valid") return "priceEntryAmount";
  if (entryId === "commerce-currency") return "priceEntryCurrency";
  if (entryId === "commerce-stock" || entryId === "type-physical-inventory") return "stockQuantity";
  const localized = entryId.match(/^content-(zh|en|es|fr|ru|ar)-(title|description)$/);
  if (localized) {
    const [, locale, field] = localized;
    if (locale === "en") return field === "title" ? "title" : "description";
    return `translation_${locale}_${field === "title" ? "name" : "description"}`;
  }
  return "";
}

function focusTarget(targetId: string, fieldName: string) {
  const section = document.getElementById(targetId);
  if (!section) return;
  if (section instanceof HTMLDetailsElement) {
    section.open = true;
    section.dispatchEvent(new Event("toggle"));
  }
  section.scrollIntoView({ behavior: "smooth", block: "start" });
  window.setTimeout(() => {
    const namedField = fieldName
      ? section.querySelector<HTMLElement>(`[name="${CSS.escape(fieldName)}"]`)
      : null;
    const field = namedField
      ?? section.querySelector<HTMLElement>("input:not([type='hidden']):not([disabled]), textarea:not([disabled]), select:not([disabled])")
      ?? section.querySelector<HTMLElement>("button:not([disabled])");
    field?.focus({ preventScroll: true });
  }, 180);
}

export function ProductPublishChecklistPanel({
  actionBaseHref,
  defaultExpanded = false,
  openRequestRevision = 0,
  ...options
}: ProductPublishChecklistPanelProps) {
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const [result, setResult] = useState(() => buildProductPublishChecklist(buildInitialProductPublishChecklistInput(options)));
  const [detailsOpen, setDetailsOpen] = useState(defaultExpanded);
  const groups = itemsFor(result);

  useEffect(() => {
    const form = document.getElementById("product-form");
    if (!(form instanceof HTMLFormElement)) return;

    const update = () => {
      setResult(buildProductPublishChecklist(
        buildProductPublishChecklistInputFromForm(optionsRef.current, new FormData(form))
      ));
    };
    update();
    form.addEventListener("input", update);
    form.addEventListener("change", update);
    window.addEventListener(PRODUCT_FORM_VALUES_CHANGED_EVENT, update);

    return () => {
      form.removeEventListener("input", update);
      form.removeEventListener("change", update);
      window.removeEventListener(PRODUCT_FORM_VALUES_CHANGED_EVENT, update);
    };
  }, []);

  useEffect(() => {
    const form = document.getElementById("product-form");
    setResult(buildProductPublishChecklist(
      form instanceof HTMLFormElement
        ? buildProductPublishChecklistInputFromForm(optionsRef.current, new FormData(form))
        : buildInitialProductPublishChecklistInput(optionsRef.current)
    ));
  }, [options.images, options.media, options.initialProduct.status, options.initialProduct.imageUrl]);

  useEffect(() => {
    if (openRequestRevision <= 0) return;
    setDetailsOpen(true);
    requestAnimationFrame(() => {
      const firstBlocker = document.querySelector<HTMLElement>("[data-publish-blocker='true']");
      (firstBlocker ?? document.getElementById("product-publish-readiness"))?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }, [openRequestRevision]);

  return (
    <section
      id="product-publish-readiness"
      className="scroll-mt-72 rounded-lg border bg-card p-5 shadow-sm xl:scroll-mt-52"
      aria-labelledby="product-publish-readiness-title"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Publish readiness</p>
          <h2 id="product-publish-readiness-title" className="mt-1 text-lg font-semibold">发布就绪检查</h2>
          <p className="mt-1 text-sm text-muted-foreground">基于当前未保存表单实时判断产品能否正常公开销售、询盘或交付。</p>
          <p className="mt-2 text-sm font-medium" aria-live="polite">
            {result.summary.blockers} 个阻塞 · {result.summary.warnings} 个建议
          </p>
        </div>
        <div className={`shrink-0 rounded-md border px-4 py-3 text-sm ${resultTone(result.overallStatus)}`} role={result.summary.blockers ? "alert" : "status"}>
          <span className="block text-xs font-medium opacity-80">当前结论</span>
          <strong className="mt-1 block text-base">{result.label}</strong>
        </div>
      </div>

      <button
        type="button"
        aria-expanded={detailsOpen}
        aria-controls="product-publish-readiness-details"
        onClick={() => setDetailsOpen((open) => !open)}
        className="mt-4 inline-flex min-h-9 items-center rounded-md border px-3 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {detailsOpen ? "收起发布就绪检查" : "展开发布就绪检查"}
      </button>

      {detailsOpen ? (
        <div id="product-publish-readiness-details" className="mt-5 space-y-4 border-t pt-5">
          <ReadinessGroup
            title="阻止发布"
            items={groups.blockers}
            empty="没有阻止发布的问题。"
            actionBaseHref={actionBaseHref}
            defaultLocale={options.defaultLocale}
            blocker
          />
          <ReadinessGroup
            title="建议处理"
            items={groups.suggestions}
            empty="当前没有需要处理的建议。"
            actionBaseHref={actionBaseHref}
            defaultLocale={options.defaultLocale}
          />
          <details className="rounded-md border bg-background">
            <summary className="cursor-pointer px-4 py-3 font-semibold">已通过（{groups.passed.length}）</summary>
            <div className="space-y-2 border-t p-3">
              {groups.passed.map((entry) => <ReadinessItem key={entry.id} entry={entry} actionBaseHref={actionBaseHref} defaultLocale={options.defaultLocale} />)}
            </div>
          </details>
        </div>
      ) : null}
    </section>
  );
}

function ReadinessGroup({
  title,
  items,
  empty,
  actionBaseHref,
  defaultLocale,
  blocker = false
}: {
  title: string;
  items: ProductPublishChecklistItem[];
  empty: string;
  actionBaseHref?: string;
  defaultLocale: Locale;
  blocker?: boolean;
}) {
  return (
    <section className="rounded-md border bg-background p-4" aria-label={title}>
      <h3 className="font-semibold">{title}（{items.length}）</h3>
      {items.length ? (
        <div className="mt-3 space-y-2">
          {items.map((entry) => <ReadinessItem key={entry.id} entry={entry} actionBaseHref={actionBaseHref} defaultLocale={defaultLocale} blocker={blocker} />)}
        </div>
      ) : (
        <p className="mt-3 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{empty}</p>
      )}
    </section>
  );
}

function ReadinessItem({
  entry,
  actionBaseHref,
  defaultLocale,
  blocker = false
}: {
  entry: ProductPublishChecklistItem;
  actionBaseHref?: string;
  defaultLocale: Locale;
  blocker?: boolean;
}) {
  const statusText = entry.status === "passed" ? "通过" : entry.status === "skipped" ? "信息" : blocker ? "阻塞" : "建议";
  return (
    <article data-publish-blocker={blocker ? "true" : undefined} className={`rounded-md border p-3 text-sm ${statusStyles[entry.status]}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h4 className="font-medium">{entry.label}</h4>
        <span className="rounded-full border border-current px-2 py-0.5 text-xs font-medium">{statusText}</span>
      </div>
      <p className="mt-1 opacity-90">{entry.details}</p>
      {entry.suggestion ? <p className="mt-2 text-xs opacity-80">{entry.suggestion}</p> : null}
      {entry.targetId ? (
        actionBaseHref ? (
          <a href={`${actionBaseHref}#${entry.targetId}`} className="mt-3 inline-flex rounded-md border border-current px-2.5 py-1 text-xs font-medium hover:bg-background/70">前往处理</a>
        ) : (
          <button type="button" onClick={() => focusTarget(entry.targetId as string, fieldNameForEntry(entry.id, defaultLocale))} className="mt-3 inline-flex rounded-md border border-current px-2.5 py-1 text-xs font-medium hover:bg-background/70">前往处理</button>
        )
      ) : null}
    </article>
  );
}
