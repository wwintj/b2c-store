import Link from "next/link";

import { AdminShell } from "@/components/admin-shell";
import {
  getSiteLaunchChecklist,
  type LaunchChecklistGroup,
  type LaunchChecklistItem,
  type LaunchChecklistItemStatus,
  type LaunchChecklistOverallStatus
} from "@/lib/admin/site-launch-checklist";

export const dynamic = "force-dynamic";

const overallCopy: Record<LaunchChecklistOverallStatus, { label: string; description: string; className: string }> = {
  ready: {
    label: "可以上线",
    description: "核心上线项已通过，建议仍按需复核 skipped 项。",
    className: "border-emerald-200 bg-emerald-50 text-emerald-800"
  },
  needs_attention: {
    label: "需要注意",
    description: "没有阻塞项，但仍有建议项或非阻塞问题需要处理。",
    className: "border-amber-200 bg-amber-50 text-amber-800"
  },
  not_ready: {
    label: "暂不适合上线",
    description: "存在 blocker 失败项，请先处理后再上线。",
    className: "border-red-200 bg-red-50 text-red-800"
  }
};

const statusCopy: Record<LaunchChecklistItemStatus, { label: string; icon: string; className: string }> = {
  passed: {
    label: "通过",
    icon: "✓",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700"
  },
  warning: {
    label: "建议",
    icon: "!",
    className: "border-amber-200 bg-amber-50 text-amber-700"
  },
  failed: {
    label: "失败",
    icon: "×",
    className: "border-red-200 bg-red-50 text-red-700"
  },
  skipped: {
    label: "跳过",
    icon: "i",
    className: "border-slate-200 bg-slate-50 text-slate-600"
  }
};

function getGroupStats(group: LaunchChecklistGroup) {
  return {
    blockers: group.items.filter((entry) => entry.status === "failed" && entry.severity === "blocker").length,
    warnings: group.items.filter((entry) => entry.status === "warning" || (entry.status === "failed" && entry.severity !== "blocker")).length,
    passed: group.items.filter((entry) => entry.status === "passed").length,
    skipped: group.items.filter((entry) => entry.status === "skipped").length
  };
}

function getPriorityIssues(groups: LaunchChecklistGroup[]) {
  const priority = (entry: LaunchChecklistItem) => {
    if (entry.status === "failed" && entry.severity === "blocker") return 1;
    if (entry.status === "failed") return 2;
    if (entry.status === "warning" && entry.severity === "blocker") return 3;
    if (entry.status === "warning") return 4;
    return 99;
  };

  return groups
    .flatMap((group) => group.items.map((entry) => ({ ...entry, groupLabel: group.label })))
    .filter((entry) => priority(entry) < 99)
    .sort((a, b) => priority(a) - priority(b))
    .slice(0, 5);
}

function StatusPill({ status }: { status: LaunchChecklistItemStatus }) {
  const copy = statusCopy[status];

  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold ${copy.className}`}>
      <span aria-hidden="true">{copy.icon}</span>
      {copy.label}
    </span>
  );
}

function ChecklistItemRow({ item }: { item: LaunchChecklistItem }) {
  const shouldShowActionableDetails = item.status !== "passed";

  return (
    <div
      className={`grid gap-3 rounded-lg border p-4 md:grid-cols-[auto_1fr_auto] md:items-start ${
        item.status === "failed"
          ? "border-red-200 bg-red-50/40"
          : item.status === "warning"
            ? "border-amber-200 bg-amber-50/40"
            : item.status === "skipped"
              ? "bg-slate-50/60"
              : "bg-background"
      }`}
    >
      <StatusPill status={item.status} />
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-semibold text-foreground">{item.label}</h3>
          {item.severity === "blocker" ? (
            <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700">Blocker</span>
          ) : null}
          {item.sourceLabel ? <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">{item.sourceLabel}</span> : null}
        </div>
        {shouldShowActionableDetails ? (
          <div className="mt-3 space-y-2 text-sm leading-6">
            {item.details ? (
              <p className="text-muted-foreground">
                <span className="font-semibold text-foreground">问题位置：</span>
                {item.details}
              </p>
            ) : null}
            {item.impact ? (
              <p className="text-muted-foreground">
                <span className="font-semibold text-foreground">影响：</span>
                {item.impact}
              </p>
            ) : null}
            {item.suggestion ? (
              <p className="text-amber-700">
                <span className="font-semibold">建议：</span>
                {item.suggestion}
              </p>
            ) : null}
          </div>
        ) : item.details ? (
          <p className="mt-1 text-sm leading-6 text-muted-foreground">{item.details}</p>
        ) : null}
      </div>
      {item.href ? (
        <Link
          href={item.href}
          className="inline-flex h-9 items-center justify-center rounded-md border px-3 text-sm font-medium transition hover:border-primary/50 hover:bg-muted"
        >
          {item.actionLabel ?? "去设置"}
        </Link>
      ) : null}
    </div>
  );
}

function PriorityIssues({ items }: { items: Array<LaunchChecklistItem & { groupLabel: string }> }) {
  if (!items.length) {
    return (
      <section className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-800">
        <h2 className="text-lg font-semibold">建议优先处理</h2>
        <p className="mt-2 text-sm leading-6">关键上线项已完成。你可以继续复核 skipped 项，或进入各设置页面做人工确认。</p>
      </section>
    );
  }

  return (
    <section className="rounded-xl border bg-card p-5 shadow-sm">
      <div>
        <h2 className="text-lg font-semibold">建议优先处理</h2>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">以下是当前最值得先处理的上线问题，最多显示 5 项。</p>
      </div>
      <div className="mt-4 grid gap-3">
        {items.map((entry) => (
          <div key={`${entry.groupLabel}-${entry.id}`} className="flex flex-col gap-3 rounded-lg border bg-background p-4 md:flex-row md:items-start md:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill status={entry.status} />
                <h3 className="text-sm font-semibold">{entry.label}</h3>
                <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">{entry.groupLabel}</span>
              </div>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{entry.impact || entry.details || entry.suggestion}</p>
            </div>
            {entry.href ? (
              <Link
                href={entry.href}
                className="inline-flex h-9 shrink-0 items-center justify-center rounded-md border px-3 text-sm font-medium transition hover:border-primary/50 hover:bg-muted"
              >
                {entry.actionLabel ?? "去设置"}
              </Link>
            ) : null}
          </div>
        ))}
      </div>
    </section>
  );
}

export default async function LaunchChecklistPage() {
  const checklist = await getSiteLaunchChecklist();
  const overall = overallCopy[checklist.overallStatus];
  const priorityIssues = getPriorityIssues(checklist.groups);

  return (
    <AdminShell title="站点上线检查" description="汇总站点上线前关键配置状态。此页面只读，不会修改配置或调用外部服务。">
      <div className="space-y-6">
        <section className={`rounded-xl border p-6 ${overall.className}`}>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-sm font-medium opacity-80">当前状态</p>
              <h2 className="mt-1 text-2xl font-bold">{overall.label}</h2>
              <p className="mt-2 text-sm leading-6 opacity-90">{overall.description}</p>
            </div>
            <div className="grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
              <div className="rounded-lg bg-white/70 px-4 py-3">
                <div className="text-2xl font-bold">{checklist.summary.blockers}</div>
                <div className="text-xs font-medium opacity-75">Blocker</div>
              </div>
              <div className="rounded-lg bg-white/70 px-4 py-3">
                <div className="text-2xl font-bold">{checklist.summary.warnings}</div>
                <div className="text-xs font-medium opacity-75">Warning</div>
              </div>
              <div className="rounded-lg bg-white/70 px-4 py-3">
                <div className="text-2xl font-bold">{checklist.summary.passed}</div>
                <div className="text-xs font-medium opacity-75">Passed</div>
              </div>
              <div className="rounded-lg bg-white/70 px-4 py-3">
                <div className="text-2xl font-bold">{checklist.summary.skipped}</div>
                <div className="text-xs font-medium opacity-75">Skipped</div>
              </div>
            </div>
          </div>
        </section>

        <div className="rounded-lg border bg-card p-4 text-sm leading-6 text-muted-foreground">
          说明：上线检查会读取现有站点、SEO、联系方式、法务、商城和通知配置，帮助站长判断是否具备基础上线条件。它不会提交 IndexNow、不会调用 AI，也不会修改任何设置。
        </div>

        <PriorityIssues items={priorityIssues} />

        <div className="space-y-5">
          {checklist.groups.map((group) => {
            const stats = getGroupStats(group);

            return (
              <section key={group.id} className="rounded-xl border bg-card p-5 shadow-sm">
                <div className="flex flex-col gap-3 border-b pb-4 md:flex-row md:items-start md:justify-between">
                  <div>
                    <h2 className="text-lg font-semibold">{group.label}</h2>
                    {group.description ? <p className="mt-1 text-sm leading-6 text-muted-foreground">{group.description}</p> : null}
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    {stats.blockers ? <span className="rounded-full bg-red-100 px-2.5 py-1 font-semibold text-red-700">{stats.blockers} blocker</span> : null}
                    {stats.warnings ? <span className="rounded-full bg-amber-100 px-2.5 py-1 font-semibold text-amber-700">{stats.warnings} warning</span> : null}
                    <span className="rounded-full bg-emerald-100 px-2.5 py-1 font-semibold text-emerald-700">{stats.passed} passed</span>
                    {stats.skipped ? <span className="rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-slate-600">{stats.skipped} skipped</span> : null}
                  </div>
                </div>
                <div className="mt-4 space-y-3">
                  {group.items.map((entry) => (
                    <ChecklistItemRow key={entry.id} item={entry} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </AdminShell>
  );
}
