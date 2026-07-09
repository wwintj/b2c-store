"use client";

import { type BlogPublishChecklistResult, type BlogPublishChecklistItemStatus } from "@/lib/blog-publish-checklist";

const overallLabels: Record<BlogPublishChecklistResult["overallStatus"], string> = {
  ready: "可以发布",
  needs_attention: "需要注意",
  not_ready: "暂不适合发布"
};

const overallClasses: Record<BlogPublishChecklistResult["overallStatus"], string> = {
  ready: "border-emerald-300 bg-emerald-50 text-emerald-800",
  needs_attention: "border-amber-300 bg-amber-50 text-amber-900",
  not_ready: "border-red-300 bg-red-50 text-red-800"
};

const statusIcon: Record<BlogPublishChecklistItemStatus, string> = {
  passed: "✓",
  warning: "!",
  failed: "×",
  skipped: "○"
};

const statusClasses: Record<BlogPublishChecklistItemStatus, string> = {
  passed: "border-emerald-200 bg-emerald-50 text-emerald-800",
  warning: "border-amber-200 bg-amber-50 text-amber-900",
  failed: "border-red-200 bg-red-50 text-red-800",
  skipped: "border-slate-200 bg-slate-50 text-slate-600"
};

export function BlogPublishChecklistPanel({ checklist }: { checklist: BlogPublishChecklistResult }) {
  return (
    <section className="space-y-4 rounded-md border bg-card p-5">
      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">发布前检查</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              基于当前表单内容实时检查；只提示，不自动保存、发布、修复或提交 IndexNow。
            </p>
          </div>
          <span className={`inline-flex w-fit items-center rounded-full border px-3 py-1 text-sm font-semibold ${overallClasses[checklist.overallStatus]}`}>
            {overallLabels[checklist.overallStatus]}
          </span>
        </div>
        <div className="grid gap-2 text-xs sm:grid-cols-4">
          <Metric label="阻塞项" value={checklist.summary.blockers} tone={checklist.summary.blockers ? "text-red-700" : "text-emerald-700"} />
          <Metric label="提醒" value={checklist.summary.warnings} tone={checklist.summary.warnings ? "text-amber-700" : "text-emerald-700"} />
          <Metric label="通过" value={checklist.summary.passed} tone="text-emerald-700" />
          <Metric label="跳过" value={checklist.summary.skipped} tone="text-muted-foreground" />
        </div>
      </div>

      <div className="space-y-3">
        {checklist.groups.map((group) => (
          <div key={group.id} className="rounded-md border bg-background p-3">
            <h3 className="font-semibold">{group.label}</h3>
            <ul className="mt-3 space-y-2">
              {group.items.map((item) => (
                <li key={item.id} className={`rounded-md border px-3 py-2 text-sm ${statusClasses[item.status]}`}>
                  <div className="flex gap-2">
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border bg-background/70 text-xs font-bold">
                      {statusIcon[item.status]}
                    </span>
                    <div className="min-w-0">
                      <p className="font-medium">{item.label}</p>
                      {item.details ? <p className="mt-1 text-xs opacity-80">{item.details}</p> : null}
                      {item.suggestion ? <p className="mt-1 text-xs opacity-80">建议：{item.suggestion}</p> : null}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function Metric({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="rounded-md border bg-background px-3 py-2">
      <p className="text-muted-foreground">{label}</p>
      <p className={`mt-1 text-lg font-semibold ${tone}`}>{value}</p>
    </div>
  );
}
