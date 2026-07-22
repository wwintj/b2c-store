import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { highRiskAuditActions } from "@/lib/admin/audit-log";
import { redactSensitive } from "@/lib/security/redact-sensitive";
import { prisma } from "@/lib/prisma";
import { adminTimeZoneDescription, formatAdminDate, getAdminTimeZone } from "@/lib/admin/admin-time";
import { auditActionLabel, auditEntityHref } from "@/lib/admin/audit-log-labels";

function jsonBlock(value: unknown) {
  const safeValue = redactSensitive(value);

  return (
    <pre className="max-h-[480px] overflow-auto rounded-lg bg-muted p-4 text-xs leading-relaxed">
      {JSON.stringify(safeValue ?? null, null, 2)}
    </pre>
  );
}

function detailRow(label: string, value: React.ReactNode) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <div className="mt-1 text-sm">{value || "-"}</div>
    </div>
  );
}

export default async function AuditLogDetailPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  await requireSuperAdmin("/admin/audit-logs");
  const { id } = await params;

  const [log, timeZone] = await Promise.all([prisma.auditLog.findUnique({ where: { id } }), getAdminTimeZone()]);

  if (!log) {
    notFound();
  }

  return (
    <AdminShell
      title="操作日志详情"
      description={`查看单次后台操作的审计上下文。敏感字段已脱敏。${adminTimeZoneDescription(timeZone)}`}
      callbackUrl={`/admin/audit-logs/${id}`}
    >
      <div className="space-y-6">
        <Link href="/admin/audit-logs" className="text-sm text-primary hover:underline">
          返回操作日志
        </Link>

        <section className="rounded-xl border bg-card p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <h2 className="text-xl font-semibold">{auditActionLabel(log.action)}</h2>
            {highRiskAuditActions.has(log.action) ? (
              <span className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-medium text-red-700">
                高风险
              </span>
            ) : null}
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {detailRow("管理员本地时间", formatAdminDate(log.createdAt, timeZone, true))}
            {detailRow("UTC 时间", log.createdAt.toISOString())}
            {detailRow("内部 Action Code", log.action)}
            {detailRow("操作人", log.actorEmail)}
            {detailRow("角色", log.actorRole)}
            {detailRow("对象类型", log.entityType)}
            {detailRow("对象 ID", log.entityId)}
            {detailRow("对象标签", log.entityLabel)}
            {detailRow("IP", log.ipAddress)}
            {detailRow("路径", log.path)}
            {detailRow("User Agent", log.userAgent)}
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            {log.actorUserId ? <Link href={`/admin/users/${encodeURIComponent(log.actorUserId)}`} className="text-sm text-primary hover:underline">查看操作人账户</Link> : null}
            {auditEntityHref(log.entityType, log.entityId) ? <Link href={auditEntityHref(log.entityType, log.entityId)!} className="text-sm text-primary hover:underline">查看关联对象</Link> : null}
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            <h3 className="font-semibold">修改前摘要</h3>
            {jsonBlock(log.beforeJson)}
          </div>
          <div className="space-y-3">
            <h3 className="font-semibold">修改后摘要</h3>
            {jsonBlock(log.afterJson)}
          </div>
        </section>

        <section className="space-y-3">
          <h3 className="font-semibold">Metadata</h3>
          {jsonBlock(log.metadata)}
        </section>
      </div>
    </AdminShell>
  );
}
