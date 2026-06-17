import Link from "next/link";
import { Prisma } from "@prisma/client";
import { AdminShell } from "@/components/admin-shell";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { highRiskAuditActions } from "@/lib/admin/audit-log";
import { prisma } from "@/lib/prisma";

const rangeLabels = {
  "24h": "最近 24 小時",
  "7d": "最近 7 天",
  "30d": "最近 30 天"
};

function normalize(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function rangeStart(range: string) {
  const now = Date.now();
  if (range === "7d") return new Date(now - 7 * 24 * 60 * 60 * 1000);
  if (range === "30d") return new Date(now - 30 * 24 * 60 * 60 * 1000);
  return new Date(now - 24 * 60 * 60 * 1000);
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("zh-TW", {
    dateStyle: "short",
    timeStyle: "medium",
    timeZone: "UTC"
  }).format(date);
}

function truncate(value: string | null, maxLength = 90) {
  if (!value) return "-";
  return value.length > maxLength ? `${value.slice(0, maxLength)}...` : value;
}

function statCard(label: string, value: number, description: string) {
  return (
    <div className="rounded-xl border bg-card p-4 shadow-sm">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-2 text-3xl font-semibold">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{description}</p>
    </div>
  );
}

export default async function AuditLogsPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireSuperAdmin("/admin/audit-logs");
  const query = await searchParams;
  const actorEmail = normalize(query.actorEmail).trim();
  const action = normalize(query.action).trim();
  const entityType = normalize(query.entityType).trim();
  const entityId = normalize(query.entityId).trim();
  const risk = normalize(query.risk).trim();
  const range = normalize(query.range) || "24h";
  const since = rangeStart(range);
  const highRiskActions = Array.from(highRiskAuditActions);

  const where: Prisma.AuditLogWhereInput = {
    createdAt: {
      gte: since
    }
  };

  if (actorEmail) {
    where.actorEmail = {
      contains: actorEmail
    };
  }

  if (action) {
    where.action = action;
  }

  if (entityType) {
    where.entityType = entityType;
  }

  if (entityId) {
    where.entityId = {
      contains: entityId
    };
  }

  if (risk === "high") {
    where.action = {
      in: highRiskActions
    };
  }

  const last24Hours = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const last7Days = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [logs, actions, entityTypes, count24h, count7d, currentAdminCount, highRiskCount] =
    await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: 100
      }),
      prisma.auditLog.findMany({
        distinct: ["action"],
        select: { action: true },
        orderBy: { action: "asc" }
      }),
      prisma.auditLog.findMany({
        distinct: ["entityType"],
        select: { entityType: true },
        orderBy: { entityType: "asc" }
      }),
      prisma.auditLog.count({
        where: { createdAt: { gte: last24Hours } }
      }),
      prisma.auditLog.count({
        where: { createdAt: { gte: last7Days } }
      }),
      prisma.auditLog.count({
        where: {
          actorUserId: session.user.id,
          createdAt: { gte: last7Days }
        }
      }),
      prisma.auditLog.count({
        where: {
          action: { in: highRiskActions },
          createdAt: { gte: last7Days }
        }
      })
    ]);

  return (
    <AdminShell
      title="操作日志"
      description="查看后台关键操作的审计记录。建议至少保留管理员操作日志 180 天。"
      callbackUrl="/admin/audit-logs"
    >
      <div className="space-y-8">
        <section className="grid gap-4 md:grid-cols-4">
          {statCard("24 小时操作数", count24h, "所有后台审计操作")}
          {statCard("7 天操作数", count7d, "最近 7 天所有操作")}
          {statCard("我的 7 天操作", currentAdminCount, "当前管理员最近操作")}
          {statCard("7 天高风险操作", highRiskCount, "删除、支付、设置等敏感操作")}
        </section>

        <section className="rounded-xl border bg-card p-4 shadow-sm">
          <form className="grid gap-4 md:grid-cols-[1fr_1fr_1fr_1fr_1fr_auto]" action="/admin/audit-logs">
            <label className="space-y-1 text-sm">
              <span className="text-muted-foreground">操作人邮箱</span>
              <input
                name="actorEmail"
                defaultValue={actorEmail}
                className="h-10 w-full rounded-md border bg-background px-3"
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-muted-foreground">操作类型</span>
              <select name="action" defaultValue={action} className="h-10 w-full rounded-md border bg-background px-3">
                <option value="">全部</option>
                {actions.map((item) => (
                  <option key={item.action} value={item.action}>
                    {item.action}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-muted-foreground">对象类型</span>
              <select name="entityType" defaultValue={entityType} className="h-10 w-full rounded-md border bg-background px-3">
                <option value="">全部</option>
                {entityTypes.map((item) => (
                  <option key={item.entityType} value={item.entityType}>
                    {item.entityType}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-muted-foreground">对象 ID</span>
              <input
                name="entityId"
                defaultValue={entityId}
                className="h-10 w-full rounded-md border bg-background px-3"
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-muted-foreground">时间 / 风险</span>
              <div className="grid grid-cols-2 gap-2">
                <select name="range" defaultValue={rangeLabels[range as keyof typeof rangeLabels] ? range : "24h"} className="h-10 rounded-md border bg-background px-3">
                  {Object.entries(rangeLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
                <select name="risk" defaultValue={risk} className="h-10 rounded-md border bg-background px-3">
                  <option value="">全部</option>
                  <option value="high">高风险</option>
                </select>
              </div>
            </label>
            <button
              type="submit"
              className="self-end rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              筛选
            </button>
          </form>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">日志列表</h2>
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full min-w-[1120px] text-left text-sm">
              <thead className="bg-muted text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">时间</th>
                  <th className="px-3 py-2 font-medium">操作人</th>
                  <th className="px-3 py-2 font-medium">角色</th>
                  <th className="px-3 py-2 font-medium">操作</th>
                  <th className="px-3 py-2 font-medium">对象</th>
                  <th className="px-3 py-2 font-medium">标签</th>
                  <th className="px-3 py-2 font-medium">IP</th>
                  <th className="px-3 py-2 font-medium">User Agent</th>
                  <th className="px-3 py-2 font-medium">详情</th>
                </tr>
              </thead>
              <tbody>
                {logs.length ? (
                  logs.map((log) => (
                    <tr key={log.id} className="border-t align-top">
                      <td className="px-3 py-2">{formatDate(log.createdAt)}</td>
                      <td className="px-3 py-2">{log.actorEmail || "-"}</td>
                      <td className="px-3 py-2">{log.actorRole || "-"}</td>
                      <td className="px-3 py-2">
                        <span>{log.action}</span>
                        {highRiskAuditActions.has(log.action) ? (
                          <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
                            高风险
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-2">
                        {log.entityType}
                        {log.entityId ? <span className="block text-xs text-muted-foreground">{log.entityId}</span> : null}
                      </td>
                      <td className="px-3 py-2">{log.entityLabel || "-"}</td>
                      <td className="px-3 py-2">{log.ipAddress || "-"}</td>
                      <td className="px-3 py-2">{truncate(log.userAgent)}</td>
                      <td className="px-3 py-2">
                        <Link href={`/admin/audit-logs/${log.id}`} className="text-primary hover:underline">
                          查看
                        </Link>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={9} className="px-3 py-6 text-center text-muted-foreground">
                      暂无操作日志
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
