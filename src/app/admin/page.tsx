import Link from "next/link";

import { AdminShell } from "@/components/admin-shell";
import { getAdminDashboardOverview, type DashboardCard, type DashboardStatus } from "@/lib/admin/admin-dashboard";

export const dynamic = "force-dynamic";

const statusMeta: Record<DashboardStatus, { label: string; className: string; dotClassName: string }> = {
  good: {
    label: "正常",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
    dotClassName: "bg-emerald-500"
  },
  warning: {
    label: "注意",
    className: "border-amber-200 bg-amber-50 text-amber-700",
    dotClassName: "bg-amber-500"
  },
  critical: {
    label: "紧急",
    className: "border-red-200 bg-red-50 text-red-700",
    dotClassName: "bg-red-500"
  },
  info: {
    label: "信息",
    className: "border-blue-200 bg-blue-50 text-blue-700",
    dotClassName: "bg-blue-500"
  },
  skipped: {
    label: "跳过",
    className: "border-slate-200 bg-slate-50 text-slate-600",
    dotClassName: "bg-slate-400"
  }
};

function StatusBadge({ status }: { status: DashboardStatus }) {
  const meta = statusMeta[status];

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${meta.className}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClassName}`} />
      {meta.label}
    </span>
  );
}

function DashboardCardView({ card }: { card: DashboardCard }) {
  return (
    <section className="flex min-h-[260px] flex-col rounded-xl border bg-card p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold">{card.title}</h2>
          <p className="mt-2 text-sm font-medium text-foreground">{card.summary}</p>
        </div>
        <StatusBadge status={card.status} />
      </div>

      {card.description ? <p className="mt-3 text-sm leading-6 text-muted-foreground">{card.description}</p> : null}

      {card.metrics?.length ? (
        <div className="mt-4 grid grid-cols-2 gap-3">
          {card.metrics.map((metric) => (
            <div key={metric.label} className="rounded-lg border bg-background p-3">
              <p className="text-xs text-muted-foreground">{metric.label}</p>
              <p className={`mt-1 text-base font-semibold ${metric.tone === "critical" ? "text-red-700" : metric.tone === "warning" ? "text-amber-700" : ""}`}>
                {metric.value}
              </p>
            </div>
          ))}
        </div>
      ) : null}

      {card.issues?.length ? (
        <div className="mt-4 space-y-2">
          {card.issues.slice(0, 3).map((issue) => (
            <div key={issue.label} className="flex items-start gap-2 rounded-lg bg-muted/40 p-2 text-sm">
              <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${statusMeta[issue.status].dotClassName}`} />
              {issue.href ? (
                <Link href={issue.href} className="leading-5 text-foreground hover:text-primary hover:underline">
                  {issue.label}
                </Link>
              ) : (
                <span className="leading-5 text-foreground">{issue.label}</span>
              )}
            </div>
          ))}
        </div>
      ) : null}

      {card.actions?.length ? (
        <div className="mt-auto flex flex-wrap gap-2 pt-5">
          {card.actions.map((action, index) => (
            <Link
              key={action.href}
              href={action.href}
              className={
                index === 0
                  ? "inline-flex h-9 items-center justify-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground transition hover:opacity-90"
                  : "inline-flex h-9 items-center justify-center rounded-md border px-3 text-sm font-medium transition hover:border-primary/50 hover:bg-muted"
              }
            >
              {action.label}
            </Link>
          ))}
        </div>
      ) : null}
    </section>
  );
}

export default async function AdminHomePage() {
  const dashboard = await getAdminDashboardOverview();

  return (
    <AdminShell title="站点运营总览" description="后台首页只读汇总站点上线、语言、SEO、联系、Blog、媒体和商城状态。">
      <div className="space-y-6">
        <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
          <div className="border-b bg-muted/30 p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Site Launch Status</p>
                <h2 className="mt-2 text-3xl font-bold">{dashboard.launch.label}</h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{dashboard.launch.summary}</p>
              </div>
              <Link
                href="/admin/settings/launch-checklist"
                className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:opacity-90"
              >
                查看上线检查
              </Link>
            </div>
          </div>

          <div className="p-6">
            {dashboard.launch.priorityIssues.length ? (
              <div className="grid gap-3 md:grid-cols-3">
                {dashboard.launch.priorityIssues.map((issue) => (
                  <div key={`${issue.groupLabel}-${issue.id}`} className="rounded-xl border bg-background p-4">
                    <div className="flex items-center justify-between gap-3">
                      <StatusBadge status={issue.status === "failed" ? "critical" : "warning"} />
                      <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">{issue.groupLabel}</span>
                    </div>
                    <h3 className="mt-3 text-sm font-semibold">{issue.label}</h3>
                    <p className="mt-2 line-clamp-3 text-sm leading-6 text-muted-foreground">{issue.impact || issue.details || issue.suggestion}</p>
                    {issue.href ? (
                      <Link href={issue.href} className="mt-3 inline-flex text-sm font-medium text-primary hover:underline">
                        {issue.actionLabel ?? "去设置"}
                      </Link>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-800">
                关键上线项已完成。你可以继续进入上线检查页面复核 skipped 项，或按需人工检查客户站内容。
              </div>
            )}
          </div>
        </section>

        <div className="grid gap-4 xl:grid-cols-2">
          {dashboard.cards.filter((card) => card.id !== "launch").map((card) => (
            <DashboardCardView key={card.id} card={card} />
          ))}
        </div>
      </div>
    </AdminShell>
  );
}
