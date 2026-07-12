import Link from "next/link";

import { AdminShell } from "@/components/admin-shell";
import {
  getProductionHealthReport,
  type ProductionHealthGroup,
  type ProductionHealthItem,
  type ProductionHealthStatus
} from "@/lib/admin/production-health";

export const dynamic = "force-dynamic";

const statusCopy: Record<ProductionHealthStatus, { label: string; icon: string; className: string }> = {
  pass: {
    label: "通过",
    icon: "✓",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700"
  },
  warning: {
    label: "注意",
    icon: "!",
    className: "border-amber-200 bg-amber-50 text-amber-700"
  },
  fail: {
    label: "失败",
    icon: "×",
    className: "border-red-200 bg-red-50 text-red-700"
  },
  info: {
    label: "信息",
    icon: "i",
    className: "border-blue-200 bg-blue-50 text-blue-700"
  },
  skipped: {
    label: "跳过",
    icon: "−",
    className: "border-slate-200 bg-slate-50 text-slate-600"
  }
};

const summaryCards: Array<{
  key: keyof Awaited<ReturnType<typeof getProductionHealthReport>>["summary"];
  label: string;
  className: string;
}> = [
  { key: "total", label: "全部检查", className: "border-slate-200 bg-slate-50 text-slate-800" },
  { key: "pass", label: "通过", className: "border-emerald-200 bg-emerald-50 text-emerald-800" },
  { key: "warning", label: "注意", className: "border-amber-200 bg-amber-50 text-amber-800" },
  { key: "fail", label: "失败", className: "border-red-200 bg-red-50 text-red-800" },
  { key: "info", label: "信息", className: "border-blue-200 bg-blue-50 text-blue-800" },
  { key: "skipped", label: "跳过", className: "border-slate-200 bg-slate-50 text-slate-700" }
];

function StatusPill({ status }: { status: ProductionHealthStatus }) {
  const copy = statusCopy[status];

  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold ${copy.className}`}>
      <span aria-hidden="true">{copy.icon}</span>
      {copy.label}
    </span>
  );
}

function getGroupStats(group: ProductionHealthGroup) {
  return {
    pass: group.items.filter((entry) => entry.status === "pass").length,
    warning: group.items.filter((entry) => entry.status === "warning").length,
    fail: group.items.filter((entry) => entry.status === "fail").length,
    info: group.items.filter((entry) => entry.status === "info").length,
    skipped: group.items.filter((entry) => entry.status === "skipped").length
  };
}

function HealthItemRow({ item }: { item: ProductionHealthItem }) {
  return (
    <div
      className={`grid gap-3 rounded-lg border p-4 md:grid-cols-[auto_1fr_auto] md:items-start ${
        item.status === "fail"
          ? "border-red-200 bg-red-50/40"
          : item.status === "warning"
            ? "border-amber-200 bg-amber-50/40"
            : item.status === "info"
              ? "border-blue-100 bg-blue-50/30"
              : item.status === "skipped"
                ? "bg-slate-50/60"
                : "bg-background"
      }`}
    >
      <StatusPill status={item.status} />
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-foreground">{item.label}</h3>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">{item.message}</p>
        {item.detail ? (
          <p className="mt-2 break-words rounded-md bg-muted/60 px-3 py-2 text-xs leading-5 text-muted-foreground">
            {item.detail}
          </p>
        ) : null}
      </div>
      {item.actionHref ? (
        <Link
          href={item.actionHref}
          className="inline-flex h-9 shrink-0 items-center justify-center rounded-md border px-3 text-sm font-medium transition hover:border-primary/50 hover:bg-muted"
        >
          {item.actionLabel ?? "查看"}
        </Link>
      ) : null}
    </div>
  );
}

export default async function ProductionHealthPage() {
  const report = await getProductionHealthReport();

  return (
    <AdminShell
      title="生产环境健康检查"
      description="只读检查生产环境关键状态，不修改配置、不执行脚本、不调用外部 API，也不显示密钥。"
    >
      <div className="space-y-6">
        <section className="rounded-xl border bg-card p-5 shadow-sm">
          <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
            <div>
              <h2 className="text-lg font-semibold">检查摘要</h2>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                这里适合上线后巡检、部署后复核和客户站交付前确认。所有检查都保持只读，失败项会安全捕获并隐藏敏感信息。
              </p>
            </div>
            <Link
              href="/admin/settings/launch-checklist"
              className="inline-flex h-9 shrink-0 items-center justify-center rounded-md border px-3 text-sm font-medium transition hover:border-primary/50 hover:bg-muted"
            >
              查看上线检查
            </Link>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            {summaryCards.map((card) => (
              <div key={card.key} className={`rounded-lg border px-4 py-3 ${card.className}`}>
                <div className="text-2xl font-bold">{report.summary[card.key]}</div>
                <div className="text-xs font-semibold opacity-75">{card.label}</div>
              </div>
            ))}
          </div>
        </section>

        <div className="rounded-lg border bg-card p-4 text-sm leading-6 text-muted-foreground">
          安全说明：本页会区分进程环境变量和后台加密配置；不会发送测试邮件、Telegram、支付请求或 IndexNow 提交；不会执行 shell / git / mysqldump；不会显示 DATABASE_URL、API Key、SMTP 密码、支付密钥等真实值。
        </div>

        <div className="space-y-5">
          {report.groups.map((group) => {
            const stats = getGroupStats(group);

            return (
              <section key={group.id} className="rounded-xl border bg-card p-5 shadow-sm">
                <div className="flex flex-col gap-3 border-b pb-4 md:flex-row md:items-start md:justify-between">
                  <div>
                    <h2 className="text-lg font-semibold">{group.title}</h2>
                    {group.description ? <p className="mt-1 text-sm leading-6 text-muted-foreground">{group.description}</p> : null}
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    {stats.fail ? <span className="rounded-full bg-red-100 px-2.5 py-1 font-semibold text-red-700">{stats.fail} fail</span> : null}
                    {stats.warning ? <span className="rounded-full bg-amber-100 px-2.5 py-1 font-semibold text-amber-700">{stats.warning} warning</span> : null}
                    {stats.pass ? <span className="rounded-full bg-emerald-100 px-2.5 py-1 font-semibold text-emerald-700">{stats.pass} pass</span> : null}
                    {stats.info ? <span className="rounded-full bg-blue-100 px-2.5 py-1 font-semibold text-blue-700">{stats.info} info</span> : null}
                    {stats.skipped ? <span className="rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-slate-600">{stats.skipped} skipped</span> : null}
                  </div>
                </div>
                <div className="mt-4 space-y-3">
                  {group.items.map((entry) => (
                    <HealthItemRow key={entry.id} item={entry} />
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
