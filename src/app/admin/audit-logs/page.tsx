import Link from "next/link";
import { Prisma } from "@prisma/client";
import { AdminShell } from "@/components/admin-shell";
import { Button } from "@/components/ui/button";
import { adminTimeZoneDescription, formatAdminDate, getAdminTimeZone } from "@/lib/admin/admin-time";
import { highRiskAuditActions } from "@/lib/admin/audit-log";
import { auditActionLabel } from "@/lib/admin/audit-log-labels";
import { buildAdminPageHref, clampAdminPage, parseAdminPage, parseAdminPageSize } from "@/lib/admin/pagination";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";

const ranges = { "24h": 1, "7d": 7, "30d": 30, "90d": 90, "180d": 180 } as const;
function first(value: string | string[] | undefined) { return Array.isArray(value) ? value[0] ?? "" : value ?? ""; }
function rangeStart(range: string) { return range === "all" ? null : new Date(Date.now() - (ranges[range as keyof typeof ranges] ?? 1) * 86400000); }

export default async function AuditLogsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireSuperAdmin("/admin/audit-logs");
  const query = await searchParams;
  const actorEmail = first(query.actorEmail).trim(); const action = first(query.action).trim(); const entityType = first(query.entityType).trim(); const entityId = first(query.entityId).trim();
  const risk = first(query.risk) === "high" ? "high" : "all";
  const range = first(query.range) === "all" || Object.hasOwn(ranges, first(query.range)) ? first(query.range) : "24h";
  const requestedPage = parseAdminPage(first(query.page)); const pageSize = parseAdminPageSize(first(query.pageSize));
  const conditions: Prisma.AuditLogWhereInput[] = [];
  const since = rangeStart(range); if (since) conditions.push({ createdAt: { gte: since } });
  if (actorEmail) conditions.push({ actorEmail: { contains: actorEmail } }); if (action) conditions.push({ action });
  if (entityType) conditions.push({ entityType }); if (entityId) conditions.push({ entityId: { contains: entityId } });
  if (risk === "high") conditions.push({ action: { in: Array.from(highRiskAuditActions) } });
  const where: Prisma.AuditLogWhereInput = conditions.length ? { AND: conditions } : {};
  const total = await prisma.auditLog.count({ where }); const { page, totalPages } = clampAdminPage(requestedPage, total, pageSize);
  const last24h = new Date(Date.now() - 86400000); const last7d = new Date(Date.now() - 7 * 86400000); const highRisk = Array.from(highRiskAuditActions);
  const [logs, recentHighRisk, actions, entityTypes, count24h, count7d, mine7d, highRisk7d, timeZone] = await Promise.all([
    prisma.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
    prisma.auditLog.findMany({ where: { action: { in: highRisk } }, orderBy: { createdAt: "desc" }, take: 10 }),
    prisma.auditLog.findMany({ distinct: ["action"], select: { action: true }, orderBy: { action: "asc" } }),
    prisma.auditLog.findMany({ distinct: ["entityType"], select: { entityType: true }, orderBy: { entityType: "asc" } }),
    prisma.auditLog.count({ where: { createdAt: { gte: last24h } } }), prisma.auditLog.count({ where: { createdAt: { gte: last7d } } }),
    prisma.auditLog.count({ where: { actorUserId: session.user.id, createdAt: { gte: last7d } } }), prisma.auditLog.count({ where: { action: { in: highRisk }, createdAt: { gte: last7d } } }), getAdminTimeZone()
  ]);
  const href = (nextPage: number) => buildAdminPageHref("/admin/audit-logs", { actorEmail, action, entityType, entityId, risk, range, page: nextPage, pageSize });
  return (
    <AdminShell title="操作日志" description={`查看后台关键操作的审计记录。建议至少保留 180 天。${adminTimeZoneDescription(timeZone)}`} callbackUrl="/admin/audit-logs"><div className="space-y-6">
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[["24 小时操作", count24h], ["7 天操作", count7d], ["我的 7 天操作", mine7d], ["7 天高风险操作", highRisk7d]].map(([label, value]) => <div key={String(label)} className="rounded-lg border bg-card p-4"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-3xl font-semibold">{value}</p></div>)}</section>
      <section className="space-y-3"><h2 className="text-xl font-semibold">最近高风险操作</h2><div className="overflow-x-auto rounded-lg border"><table className="w-full min-w-[820px] text-left text-sm"><thead className="bg-red-50"><tr>{["时间", "操作人", "操作", "对象", "IP", "详情"].map((label) => <th key={label} className="px-3 py-2 font-medium">{label}</th>)}</tr></thead><tbody>{recentHighRisk.length ? recentHighRisk.map((log) => <tr key={log.id} className="border-t"><td className="px-3 py-3">{formatAdminDate(log.createdAt, timeZone, true)}</td><td className="px-3 py-3">{log.actorEmail || "-"}</td><td className="px-3 py-3"><span className="font-medium">{auditActionLabel(log.action)}</span><span className="block text-xs text-muted-foreground">{log.action}</span></td><td className="px-3 py-3">{log.entityLabel || log.entityId || log.entityType}</td><td className="px-3 py-3">{log.ipAddress || "-"}</td><td className="px-3 py-3"><Link className="text-primary hover:underline" href={`/admin/audit-logs/${log.id}`}>查看</Link></td></tr>) : <tr><td colSpan={6} className="px-3 py-6 text-center text-muted-foreground">暂无高风险操作</td></tr>}</tbody></table></div></section>
      <form action="/admin/audit-logs" className="grid gap-3 rounded-lg border bg-card p-4 md:grid-cols-3 xl:grid-cols-6"><label className="text-sm">操作人邮箱<input name="actorEmail" defaultValue={actorEmail} className="mt-1 h-10 w-full rounded-md border bg-background px-3" /></label><label className="text-sm">操作类型<select name="action" defaultValue={action} className="mt-1 h-10 w-full rounded-md border bg-background px-3"><option value="">全部</option>{actions.map((item) => <option key={item.action} value={item.action}>{auditActionLabel(item.action)}</option>)}</select></label><label className="text-sm">对象类型<select name="entityType" defaultValue={entityType} className="mt-1 h-10 w-full rounded-md border bg-background px-3"><option value="">全部</option>{entityTypes.map((item) => <option key={item.entityType}>{item.entityType}</option>)}</select></label><label className="text-sm">对象 ID<input name="entityId" defaultValue={entityId} className="mt-1 h-10 w-full rounded-md border bg-background px-3" /></label><label className="text-sm">时间范围<select name="range" defaultValue={range} className="mt-1 h-10 w-full rounded-md border bg-background px-3">{[...Object.keys(ranges), "all"].map((value) => <option key={value} value={value}>{value === "all" ? "全部时间" : value}</option>)}</select></label><label className="text-sm">风险<select name="risk" defaultValue={risk} className="mt-1 h-10 w-full rounded-md border bg-background px-3"><option value="all">全部</option><option value="high">高风险</option></select></label><label className="text-sm">每页<select name="pageSize" defaultValue={pageSize} className="mt-1 h-10 rounded-md border bg-background px-3"><option>20</option><option>50</option><option>100</option></select></label><div className="flex items-end gap-2"><Button type="submit">筛选</Button><Button asChild variant="outline"><Link href="/admin/audit-logs">清除</Link></Button></div></form>
      <section className="space-y-3"><div><h2 className="text-xl font-semibold">全部日志</h2><p className="text-sm text-muted-foreground">匹配 {total} 条，第 {page} / {totalPages} 页</p></div><div className="overflow-x-auto rounded-lg border"><table className="w-full min-w-[1040px] text-left text-sm"><thead className="bg-muted/50"><tr>{["时间", "操作人", "操作", "对象", "标签", "IP", "详情"].map((label) => <th key={label} className="px-3 py-2 font-medium">{label}</th>)}</tr></thead><tbody>{logs.length ? logs.map((log) => <tr key={log.id} className="border-t align-top"><td className="px-3 py-3">{formatAdminDate(log.createdAt, timeZone, true)}</td><td className="px-3 py-3">{log.actorEmail || "-"}<span className="block text-xs text-muted-foreground">{log.actorRole || "-"}</span></td><td className="px-3 py-3"><span>{auditActionLabel(log.action)}</span>{highRiskAuditActions.has(log.action) ? <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-xs text-red-700">高风险</span> : null}<span className="block text-xs text-muted-foreground">{log.action}</span></td><td className="px-3 py-3">{log.entityType}<span className="block text-xs text-muted-foreground">{log.entityId || "-"}</span></td><td className="px-3 py-3">{log.entityLabel || "-"}</td><td className="px-3 py-3">{log.ipAddress || "-"}</td><td className="px-3 py-3"><Link className="text-primary hover:underline" href={`/admin/audit-logs/${log.id}`}>查看</Link></td></tr>) : <tr><td colSpan={7} className="px-3 py-8 text-center text-muted-foreground">暂无操作日志</td></tr>}</tbody></table></div><div className="flex items-center justify-between"><Button asChild variant="outline" size="sm" className={page <= 1 ? "pointer-events-none opacity-50" : ""}><Link href={href(Math.max(1, page - 1))}>上一页</Link></Button><span className="text-sm text-muted-foreground">第 {page} / {totalPages} 页</span><Button asChild variant="outline" size="sm" className={page >= totalPages ? "pointer-events-none opacity-50" : ""}><Link href={href(Math.min(totalPages, page + 1))}>下一页</Link></Button></div></section>
    </div></AdminShell>
  );
}
