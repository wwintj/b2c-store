import Link from "next/link";

import { AdminShell } from "@/components/admin-shell";
import {
  dashboardStatusLabel,
  getAdminDashboardOverview,
  type DashboardHealthCard,
  type DashboardKpi,
  type DashboardModuleCard,
  type DashboardRecentGroup,
  type DashboardStatus
} from "@/lib/admin/admin-dashboard";

export const dynamic = "force-dynamic";

const statusMeta: Record<DashboardStatus, { className: string; dotClassName: string }> = {
  good: {
    className: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300",
    dotClassName: "bg-emerald-500"
  },
  warning: {
    className: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300",
    dotClassName: "bg-amber-500"
  },
  critical: {
    className: "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300",
    dotClassName: "bg-red-500"
  },
  info: {
    className: "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300",
    dotClassName: "bg-blue-500"
  },
  skipped: {
    className: "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300",
    dotClassName: "bg-slate-400"
  }
};

function StatusBadge({ status, label }: { status: DashboardStatus; label?: string }) {
  const meta = statusMeta[status];

  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${meta.className}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClassName}`} />
      {label ?? dashboardStatusLabel(status)}
    </span>
  );
}

function SectionHeading({ title, description }: { title: string; description?: string }) {
  return (
    <div>
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      {description ? <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p> : null}
    </div>
  );
}

function KpiCard({ kpi }: { kpi: DashboardKpi }) {
  const body = (
    <div className="rounded-xl border bg-card p-4 shadow-sm transition-colors hover:border-primary/30 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-muted-foreground">{kpi.label}</p>
        {kpi.tone ? <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${statusMeta[kpi.tone].dotClassName}`} /> : null}
      </div>
      <p className="mt-3 break-words text-2xl font-bold tracking-tight sm:text-3xl">{kpi.value}</p>
      <p className="mt-2 text-xs leading-5 text-muted-foreground">{kpi.description}</p>
    </div>
  );

  return kpi.href ? <Link href={kpi.href} className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{body}</Link> : body;
}

function LaunchNotice({ dashboard }: { dashboard: Awaited<ReturnType<typeof getAdminDashboardOverview>> }) {
  const launch = dashboard.launch;
  const tone = launch.display === "critical" ? "critical" : launch.display === "warning" ? "warning" : launch.display === "compact" ? "good" : "skipped";

  if (launch.display === "compact") {
    return (
      <div className="flex flex-col gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200 sm:flex-row sm:items-center sm:justify-between">
        <span className="font-medium">{launch.label}</span>
        <Link href="/admin/settings/launch-checklist" className="font-medium underline-offset-4 hover:underline">
          查看上线检查 →
        </Link>
      </div>
    );
  }

  return (
    <div className={`rounded-xl border p-4 sm:p-5 ${statusMeta[tone].className}`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={tone} label={launch.display === "unavailable" ? "暂不可用" : undefined} />
            <p className="font-semibold">{launch.label}</p>
          </div>
          <p className="mt-2 text-sm leading-6 opacity-90">{launch.summary}</p>
        </div>
        <Link href="/admin/settings/launch-checklist" className="shrink-0 text-sm font-semibold underline-offset-4 hover:underline">
          查看上线检查 →
        </Link>
      </div>
      {launch.display === "critical" && launch.priorityIssues.length ? (
        <ul className="mt-3 grid gap-2 text-sm md:grid-cols-3">
          {launch.priorityIssues.map((issue) => (
            <li key={`${issue.groupLabel}-${issue.id}`} className="rounded-lg border border-current/15 bg-background/70 px-3 py-2 text-foreground">
              <span className="font-medium">{issue.label}</span>
              <span className="mt-1 block text-xs text-muted-foreground">{issue.groupLabel}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function RecentGroup({ group }: { group: DashboardRecentGroup }) {
  return (
    <section className="rounded-xl border bg-card p-4 shadow-sm sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-semibold">{group.title}</h3>
        <Link href={group.href} className="text-sm font-medium text-primary underline-offset-4 hover:underline">
          {group.actionLabel} →
        </Link>
      </div>
      {!group.available ? (
        <p className="mt-4 rounded-lg bg-muted/50 px-3 py-5 text-center text-sm text-muted-foreground">暂时无法读取该模块</p>
      ) : group.items.length ? (
        <ul className="mt-3 divide-y">
          {group.items.map((item) => (
            <li key={item.id}>
              <Link href={item.href ?? group.href} className="block py-3 transition-colors hover:text-primary">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{item.title}</p>
                    <p className="mt-1 truncate text-xs text-muted-foreground">{item.meta}</p>
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground">{item.timestamp}</span>
                </div>
                <div className="mt-2 flex items-start justify-between gap-3">
                  {item.description ? <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">{item.description}</p> : <span />}
                  {item.status && item.statusLabel ? <StatusBadge status={item.status} label={item.statusLabel} /> : null}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 rounded-lg bg-muted/50 px-3 py-5 text-center text-sm text-muted-foreground">{group.emptyLabel}</p>
      )}
    </section>
  );
}

function MetricGrid({ metrics }: { metrics: DashboardModuleCard["metrics"] }) {
  return (
    <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
      {metrics.map((metric) => (
        <div key={metric.label} className="min-w-0 border-t pt-3">
          <dt className="text-xs text-muted-foreground">{metric.label}</dt>
          <dd className={`mt-1 break-words text-sm font-semibold ${metric.tone === "critical" ? "text-red-700 dark:text-red-300" : metric.tone === "warning" ? "text-amber-700 dark:text-amber-300" : ""}`}>
            {metric.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function ModuleCard({ card }: { card: DashboardModuleCard }) {
  return (
    <section className="rounded-xl border bg-card p-4 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold">{card.title}</h3>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">{card.summary}</p>
        </div>
        <StatusBadge status={card.status} label={card.statusLabel} />
      </div>
      {card.available ? <MetricGrid metrics={card.metrics} /> : null}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t pt-4 text-sm">
        <Link href={card.primaryAction.href} className="font-semibold text-primary underline-offset-4 hover:underline">
          {card.primaryAction.label} →
        </Link>
        {card.secondaryActions?.map((action) => (
          <Link key={action.href} href={action.href} className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            {action.label}
          </Link>
        ))}
      </div>
    </section>
  );
}

function HealthCard({ card }: { card: DashboardHealthCard }) {
  return (
    <section className="rounded-xl border bg-card p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-semibold">{card.title}</h3>
        <StatusBadge status={card.status} label={card.statusLabel} />
      </div>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{card.summary}</p>
      {card.available && card.metrics.length ? (
        <dl className="mt-3 space-y-2 border-t pt-3">
          {card.metrics.map((metric) => (
            <div key={metric.label} className="flex items-start justify-between gap-3 text-sm">
              <dt className="text-muted-foreground">{metric.label}</dt>
              <dd className={`text-right font-medium ${metric.tone === "critical" ? "text-red-700 dark:text-red-300" : metric.tone === "warning" ? "text-amber-700 dark:text-amber-300" : ""}`}>{metric.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      <Link href={card.action.href} className="mt-4 inline-flex text-sm font-semibold text-primary underline-offset-4 hover:underline">
        {card.action.label} →
      </Link>
    </section>
  );
}

export default async function AdminHomePage() {
  const dashboard = await getAdminDashboardOverview();

  return (
    <AdminShell title="站点总览" description="查看核心业务数据、待处理事项和站点健康状态。">
      <div className="space-y-6">
        <div className="flex flex-col gap-2 rounded-xl border bg-muted/30 px-4 py-3 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            <span>当前模式：<strong className="font-semibold text-foreground">{dashboard.modeLabel}</strong></span>
            <span>
              统计时区：<strong className="font-semibold text-foreground">
                {dashboard.timeZoneLabel}（{dashboard.timeZone}）
              </strong>
            </span>
            <span>统计范围：今天 / 最近 7 天，截至当前时间</span>
          </div>
          <span className="shrink-0">最后更新：{dashboard.generatedAt}</span>
        </div>

        <section className="space-y-3">
          <SectionHeading title="核心业务指标" description="根据当前商城模式显示真实业务摘要，不计算虚假的趋势或混合币种金额。" />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {dashboard.kpis.map((kpi) => <KpiCard key={kpi.id} kpi={kpi} />)}
          </div>
        </section>

        <section className="space-y-4">
          <LaunchNotice dashboard={dashboard} />
          <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
            <section className="rounded-xl border bg-card p-4 shadow-sm sm:p-5">
              <SectionHeading title="待处理事项" description="优先处理可能影响销售、询盘、内容发布或站点运行的问题。" />
              {dashboard.tasks.length ? (
                <ul className="mt-4 divide-y">
                  {dashboard.tasks.map((task) => (
                    <li key={task.id} className="flex flex-col gap-3 py-3 first:pt-0 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-start gap-3">
                        <StatusBadge status={task.status} />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold">{task.label}</p>
                          <p className="mt-1 text-xs leading-5 text-muted-foreground">{task.description}</p>
                        </div>
                      </div>
                      {task.href ? (
                        <Link href={task.href} className="shrink-0 pl-0 text-sm font-semibold text-primary underline-offset-4 hover:underline sm:pl-3">
                          {task.actionLabel ?? "去处理"} →
                        </Link>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">
                  当前没有需要优先处理的事项。
                </div>
              )}
            </section>

            <section className="rounded-xl border bg-card p-4 shadow-sm sm:p-5">
              <SectionHeading title="站点状态" />
              <div className="mt-3 divide-y">
                {dashboard.siteStatus.map((item) => (
                  <div key={item.id} className="py-3 first:pt-0">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium">{item.label}</span>
                      <StatusBadge status={item.status} label={item.statusLabel} />
                    </div>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">{item.summary}</p>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 border-t pt-4 text-sm">
                <Link href="/admin/settings/launch-checklist" className="font-semibold text-primary hover:underline">查看上线检查 →</Link>
                <Link href="/admin/settings/production-health" className="text-muted-foreground hover:text-foreground hover:underline">查看生产健康 →</Link>
              </div>
            </section>
          </div>
        </section>

        <section className="space-y-3">
          <SectionHeading title="最近动态" description="最近记录最多显示 5 条，仅展示处理所需的摘要信息。" />
          <div className="grid gap-4 lg:grid-cols-2">
            {dashboard.recentGroups.map((group) => <RecentGroup key={group.id} group={group} />)}
          </div>
        </section>

        <section className="space-y-3">
          <SectionHeading title="业务模块" description="查看产品、订单、询盘与内容的核心状态。" />
          <div className="grid gap-4 md:grid-cols-2">
            {dashboard.businessModules.map((card) => <ModuleCard key={card.id} card={card} />)}
          </div>
        </section>

        <section className="space-y-3">
          <SectionHeading title="站点健康与配置" description="低频配置下移为紧凑摘要；需要时进入对应页面处理。" />
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {dashboard.healthCards.map((card) => <HealthCard key={card.id} card={card} />)}
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
