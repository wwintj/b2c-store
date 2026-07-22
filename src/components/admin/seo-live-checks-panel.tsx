"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { runSeoReadinessLiveChecks } from "@/lib/admin/seo-live-checks-actions";
import type { SeoLiveCheckGroup, SeoLiveCheckItem, SeoLiveCheckStatus, SeoLiveChecksResult } from "@/lib/admin/seo-live-checks";

const statusLabels: Record<SeoLiveCheckStatus, string> = {
  passed: "通过",
  warning: "警告",
  failed: "失败",
  skipped: "已跳过"
};

const statusClasses: Record<SeoLiveCheckStatus, string> = {
  passed: "border-emerald-300 bg-emerald-50 text-emerald-800",
  warning: "border-amber-300 bg-amber-50 text-amber-900",
  failed: "border-red-300 bg-red-50 text-red-800",
  skipped: "border-slate-300 bg-slate-50 text-slate-700"
};

const groupOrder: Array<{ id: SeoLiveCheckGroup; label: string }> = [
  { id: "core", label: "核心可访问性" },
  { id: "homepage", label: "首页 SEO 输出" },
  { id: "search", label: "搜索引擎" },
  { id: "compliance", label: "外部与合规" }
];

function formatCheckedAt(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("zh-CN", { hour12: false });
}

function ResultSummary({ result }: { result: SeoLiveChecksResult }) {
  return (
    <div className="rounded-lg border bg-background p-4 text-sm">
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <p className="font-medium">
          本次检查摘要：{result.passed} 项通过 / {result.warnings} 项警告 / {result.failed} 项失败 / {result.skipped} 项跳过
        </p>
        <p className="text-muted-foreground">{formatCheckedAt(result.checkedAt)}</p>
      </div>
      {result.siteUrl ? <p className="mt-2 break-all text-xs text-muted-foreground">站点 URL：{result.siteUrl}</p> : null}
    </div>
  );
}

function ResultItem({ item }: { item: SeoLiveCheckItem }) {
  const canOpenUrl = Boolean(item.url && /^https?:\/\//i.test(item.url) && !item.url.includes("<"));
  const fixHref = item.status === "passed" ? undefined : item.fixHref;
  return (
    <li className="rounded-lg border bg-background p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h3 className="font-semibold">{item.label}</h3>
          {item.url ? <p className="mt-1 break-all text-xs text-muted-foreground">{item.url}</p> : null}
        </div>
        <span className={`inline-flex w-fit shrink-0 items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${statusClasses[item.status]}`}>
          {statusLabels[item.status]}
        </span>
      </div>
      <dl className="mt-3 grid gap-2 text-sm md:grid-cols-2">
        {typeof item.httpStatus === "number" ? <div><dt className="text-xs font-medium text-muted-foreground">HTTP 状态</dt><dd>{item.httpStatus}</dd></div> : null}
        {typeof item.durationMs === "number" ? <div><dt className="text-xs font-medium text-muted-foreground">耗时</dt><dd>{item.durationMs} ms</dd></div> : null}
        {item.details ? <div className="md:col-span-2"><dt className="text-xs font-medium text-muted-foreground">详情</dt><dd className="mt-1 leading-6">{item.details}</dd></div> : null}
        {item.suggestion ? <div className="md:col-span-2"><dt className="text-xs font-medium text-muted-foreground">建议</dt><dd className="mt-1 leading-6 text-muted-foreground">{item.suggestion}</dd></div> : null}
      </dl>
      {fixHref || canOpenUrl ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {fixHref ? (
            <Link href={fixHref} className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
              {item.fixLabel || "去处理"}
            </Link>
          ) : null}
          {canOpenUrl ? (
            <a href={item.url} target="_blank" rel="noopener noreferrer" className="rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted">
              打开相关页面
            </a>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

function GroupedResults({ items }: { items: SeoLiveCheckItem[] }) {
  return (
    <div className="space-y-4">
      {groupOrder.map((group) => {
        const groupItems = items.filter((item) => item.group === group.id);
        if (!groupItems.length) return null;
        return (
          <section key={group.id} className="rounded-xl border bg-card p-4">
            <h3 className="font-semibold">{group.label}</h3>
            <ul className="mt-3 grid gap-3 xl:grid-cols-2">
              {groupItems.map((item) => <ResultItem key={item.id} item={item} />)}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export function SeoLiveChecksPanel() {
  const [result, setResult] = useState<SeoLiveChecksResult | null>(null);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  return (
    <section className="space-y-5 rounded-xl border bg-card p-5">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <h2 className="text-xl font-semibold">线上站点验证</h2>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">
            按需访问当前公开站点，验证首页、Sitemap、Robots、Canonical、Hreflang、搜索引擎验证和合规页面的实际输出。
          </p>
        </div>
        <Button
          type="button"
          disabled={pending}
          onClick={() => {
            setError("");
            startTransition(async () => {
              try {
                setResult(await runSeoReadinessLiveChecks());
              } catch {
                setError("线上站点验证运行失败，请稍后再试。");
              }
            });
          }}
        >
          {pending ? "运行中..." : "运行线上站点验证"}
        </Button>
      </div>

      <p className="rounded-md border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
        此检查只在点击按钮后运行，不保存检测历史，不自动修复配置，也不会提交 IndexNow。
      </p>

      {error ? <div className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div> : null}
      {pending ? <div className="rounded-lg border bg-background p-5 text-sm text-muted-foreground">正在访问公开 URL 并检查首页 HTML，请稍候...</div> : null}

      {result ? (
        <div className="space-y-4">
          <ResultSummary result={result} />
          <GroupedResults items={result.items.filter((item) => item.status === "failed" || item.status === "warning")} />
          {result.items.some((item) => item.status === "passed" || item.status === "skipped") ? (
            <details className="rounded-lg border bg-muted/20">
              <summary className="cursor-pointer px-4 py-3 text-sm font-medium">
                已通过与已跳过（{result.items.filter((item) => item.status === "passed" || item.status === "skipped").length}）
              </summary>
              <div className="border-t p-3">
                <GroupedResults items={result.items.filter((item) => item.status === "passed" || item.status === "skipped")} />
              </div>
            </details>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
