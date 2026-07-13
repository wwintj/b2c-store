"use client";

import { useEffect, useMemo, useState } from "react";
import type { Locale } from "@/i18n/routing";
import {
  buildProductPublishChecklist,
  type ProductPublishChecklistContactReadiness,
  type ProductPublishChecklistImage,
  type ProductPublishChecklistMedia,
  type ProductPublishChecklistStatus
} from "@/lib/product-publish-checklist";
import type { ProductDetailSections } from "@/lib/product-detail-sections";
import {
  buildInitialProductPublishChecklistInput,
  buildProductPublishChecklistInputFromForm
} from "@/lib/admin/product-publish-form-input";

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
  actionBaseHref?: string;
  defaultExpanded?: boolean;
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

export function ProductPublishChecklistPanel(props: ProductPublishChecklistPanelProps) {
  const [input, setInput] = useState(() => buildInitialProductPublishChecklistInput(props));
  const result = useMemo(() => buildProductPublishChecklist(input), [input]);
  const [detailsOpen, setDetailsOpen] = useState(() => Boolean(props.defaultExpanded) || result.summary.blockers > 0);

  useEffect(() => {
    const form = document.getElementById("product-form");
    if (!(form instanceof HTMLFormElement)) return;

    const update = () => setInput(buildProductPublishChecklistInputFromForm(props, new FormData(form)));
    update();
    form.addEventListener("input", update);
    form.addEventListener("change", update);

    return () => {
      form.removeEventListener("input", update);
      form.removeEventListener("change", update);
    };
  }, [props]);

  useEffect(() => {
    setDetailsOpen(Boolean(props.defaultExpanded) || result.summary.blockers > 0 || window.location.hash === "#publish-checklist");
  }, [props.defaultExpanded, result.summary.blockers]);

  useEffect(() => {
    function handleHashChange() {
      if (window.location.hash === "#publish-checklist") {
        setDetailsOpen(true);
      }
    }

    handleHashChange();
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  const overallClass = result.overallStatus === "ready"
    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
    : result.overallStatus === "needs_attention"
      ? "border-amber-200 bg-amber-50 text-amber-900"
      : "border-red-200 bg-red-50 text-red-900";
  const actionBaseHref = props.actionBaseHref ?? "";

  return (
    <details
      id="publish-checklist"
      open={detailsOpen}
      onToggle={(event) => setDetailsOpen(event.currentTarget.open)}
      className="scroll-mt-28 rounded-lg border bg-card shadow-sm"
      aria-labelledby="product-publish-checklist-title"
    >
      <summary className="cursor-pointer list-none p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Product Publish Checklist</p>
          <h2 id="product-publish-checklist-title" className="mt-1 text-lg font-semibold">发布前检查</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            基于当前表单实时检查；点击展开查看详情和处理入口。
          </p>
          <p className="mt-2 text-sm font-medium">
            发布检查：{result.label} · {result.summary.blockers} 个阻塞 / {result.summary.warnings} 个建议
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
      </summary>

      <div className="grid gap-4 border-t p-5 xl:grid-cols-2">
        {result.groups.map((group) => (
          <details key={group.id} className="rounded-md border bg-background" open={props.defaultExpanded || ["basic", "commerce", "media"].includes(group.id)}>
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
                        <a href={`${actionBaseHref}#${entry.targetId}`} className="rounded-full border px-2 py-0.5 text-xs font-medium text-primary hover:bg-primary/10">
                          去处理
                        </a>
                      ) : actionBaseHref ? (
                        <a href={actionBaseHref} className="rounded-full border px-2 py-0.5 text-xs font-medium text-primary hover:bg-primary/10">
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
    </details>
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
