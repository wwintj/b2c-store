"use client";

import { useEffect, useRef, useState } from "react";
import {
  PRODUCT_FORM_VALUES_CHANGED_EVENT,
  buildInitialProductPublishChecklistInput,
  buildProductPublishChecklistInputFromForm,
  type ProductPublishFormInputOptions
} from "@/lib/admin/product-publish-form-input";
import {
  buildProductSeoAudit,
  type ProductSeoAuditItem,
  type ProductSeoAuditItemStatus,
  type ProductSeoAuditResult
} from "@/lib/admin/product-seo-audit";

type ProductSeoAuditCardProps = ProductPublishFormInputOptions & {
  variant?: "summary" | "full";
};

const statusClass: Record<ProductSeoAuditItemStatus, string> = {
  pass: "border-emerald-200 bg-emerald-50 text-emerald-800",
  warning: "border-amber-200 bg-amber-50 text-amber-900",
  fail: "border-red-200 bg-red-50 text-red-800",
  info: "border-slate-200 bg-slate-50 text-slate-700"
};

const statusIcon: Record<ProductSeoAuditItemStatus, string> = {
  pass: "✓",
  warning: "!",
  fail: "×",
  info: "i"
};

function scoreTone(score: number) {
  if (score >= 90) return "border-emerald-200 bg-emerald-50 text-emerald-900";
  if (score >= 70) return "border-blue-200 bg-blue-50 text-blue-900";
  if (score >= 50) return "border-amber-200 bg-amber-50 text-amber-900";
  return "border-red-200 bg-red-50 text-red-900";
}

function AuditItemRow({ item }: { item: ProductSeoAuditItem }) {
  return (
    <li className={`rounded-md border p-3 text-sm ${statusClass[item.status]}`}>
      <div className="flex items-start gap-2">
        <span className="mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full border bg-background/70 text-xs font-semibold">
          {statusIcon[item.status]}
        </span>
        <div className="min-w-0">
          <p className="font-medium">
            {item.title}
            <span className="ml-2 text-xs font-normal opacity-75">{item.category}</span>
          </p>
          <p className="mt-1 opacity-90">{item.message}</p>
          {item.suggestion ? <p className="mt-1 text-xs opacity-80">{item.suggestion}</p> : null}
        </div>
      </div>
    </li>
  );
}

function AuditGroup({
  title,
  description,
  items,
  empty
}: {
  title: string;
  description: string;
  items: ProductSeoAuditItem[];
  empty: string;
}) {
  return (
    <section className="rounded-md border bg-background p-4">
      <div>
        <h3 className="font-semibold">{title}</h3>
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      </div>
      {items.length ? (
        <ul className="mt-3 space-y-2">
          {items.slice(0, 8).map((item) => (
            <AuditItemRow key={item.id} item={item} />
          ))}
        </ul>
      ) : (
        <p className="mt-3 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {empty}
        </p>
      )}
      {items.length > 8 ? (
        <p className="mt-2 text-xs text-muted-foreground">另有 {items.length - 8} 条检查项未展开显示。</p>
      ) : null}
    </section>
  );
}

function readCurrentAudit(options: ProductPublishFormInputOptions, form: HTMLFormElement | null) {
  if (!form) {
    return buildProductSeoAudit(buildInitialProductPublishChecklistInput(options));
  }

  return buildProductSeoAudit(buildProductPublishChecklistInputFromForm(options, new FormData(form)));
}

export function ProductSeoAuditCard({
  variant = "full",
  ...options
}: ProductSeoAuditCardProps) {
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const [audit, setAudit] = useState<ProductSeoAuditResult>(() =>
    buildProductSeoAudit(buildInitialProductPublishChecklistInput(options))
  );

  useEffect(() => {
    const form = document.getElementById("product-form");
    if (!(form instanceof HTMLFormElement)) {
      setAudit(buildProductSeoAudit(buildInitialProductPublishChecklistInput(optionsRef.current)));
      return;
    }

    const update = () => {
      setAudit(readCurrentAudit(optionsRef.current, form));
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
    setAudit(readCurrentAudit(optionsRef.current, form instanceof HTMLFormElement ? form : null));
  }, [options.images, options.media, options.initialProduct.status, options.initialProduct.imageUrl]);

  const topIssues = [...audit.groups.critical, ...audit.groups.recommended].slice(0, 4);
  const summaryIssues = topIssues.slice(0, 2);
  const faqOutput = audit.groups.seoOutput.find((item) => item.id === "output-faq-jsonld");

  if (variant === "summary") {
    return (
      <section className="rounded-md border bg-card p-3 text-sm" aria-labelledby="product-seo-audit-summary-title">
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">SEO Audit</p>
            <h2 id="product-seo-audit-summary-title" className="mt-1 font-semibold">SEO 与内容质量</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {audit.statusLabel} · Critical {audit.summary.critical} · Recommended {audit.summary.recommended}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              FAQPage：{faqOutput?.status === "pass" ? "Ready" : "Not generated"}
            </p>
            <p className="mt-2 text-xs font-medium text-muted-foreground">该检查不会阻止保存或发布。</p>
          </div>
          <div className={`shrink-0 rounded-md border px-3 py-2 ${scoreTone(audit.score)}`}>
            <span className="block text-xs font-medium uppercase tracking-wide opacity-80">Score</span>
            <strong className="mt-1 block text-xl leading-none">{audit.score} / 100</strong>
          </div>
        </div>
        {summaryIssues.length ? (
          <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
            {summaryIssues.map((item) => (
              <li key={`summary-${item.id}`} className="truncate">
                {item.title}：{item.message}
              </li>
            ))}
          </ul>
        ) : null}
        <a
          href="#seo-audit"
          className="mt-3 inline-flex h-8 items-center rounded-md border px-3 text-xs font-medium hover:bg-muted"
        >
          查看完整 SEO 检查
        </a>
      </section>
    );
  }

  return (
    <section className="rounded-lg border bg-card p-5 shadow-sm" aria-labelledby="product-seo-audit-full-title">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Product Detail SEO Audit</p>
          <h2 id="product-seo-audit-full-title" className="mt-1 text-lg font-semibold">SEO 与内容质量</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            这是只读检查，不会阻止保存或发布；修改表单内容后会尽量实时更新。
          </p>
        </div>
        <div className={`rounded-md border px-4 py-3 text-sm ${scoreTone(audit.score)}`}>
          <span className="block text-xs font-medium uppercase tracking-wide opacity-80">Score</span>
          <strong className="mt-1 block text-3xl leading-none">{audit.score} / 100</strong>
          <span className="mt-2 block font-medium">{audit.statusLabel}</span>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-4">
        <div className="rounded-md border bg-background p-3 text-sm">
          <span className="block text-xs text-muted-foreground">Critical</span>
          <strong className="mt-1 block">{audit.summary.critical}</strong>
        </div>
        <div className="rounded-md border bg-background p-3 text-sm">
          <span className="block text-xs text-muted-foreground">Recommended</span>
          <strong className="mt-1 block">{audit.summary.recommended}</strong>
        </div>
        <div className="rounded-md border bg-background p-3 text-sm">
          <span className="block text-xs text-muted-foreground">Info</span>
          <strong className="mt-1 block">{audit.summary.info}</strong>
        </div>
        <div className="rounded-md border bg-background p-3 text-sm">
          <span className="block text-xs text-muted-foreground">Passed</span>
          <strong className="mt-1 block">{audit.summary.passed}</strong>
        </div>
      </div>

      {topIssues.length ? (
        <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <p className="font-medium">优先处理</p>
          <ul className="mt-2 grid gap-2 md:grid-cols-2">
            {topIssues.map((item) => (
              <li key={`top-${item.id}`}>{item.title}：{item.message}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-5 grid gap-4 xl:grid-cols-2">
        <AuditGroup
          title="Critical"
          description="影响产品详情 SEO 或核心内容完整度的重点问题。"
          items={audit.groups.critical}
          empty="没有 critical 问题。"
        />
        <AuditGroup
          title="Recommended"
          description="建议优化项，完善后更利于 SEO、转化和内容质量。"
          items={audit.groups.recommended}
          empty="没有 recommended 问题。"
        />
        <AuditGroup
          title="SEO Output"
          description="展示当前产品详情页可能输出的结构化数据状态。"
          items={audit.groups.seoOutput}
          empty="SEO Output 暂无可展示状态。"
        />
        <AuditGroup
          title="Info / Passed"
          description="已通过或提示类项目，不用于阻止保存和发布。"
          items={audit.groups.info.slice(0, 8)}
          empty="暂无 info 项。"
        />
      </div>
    </section>
  );
}
