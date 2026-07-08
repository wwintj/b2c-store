import Link from "next/link";
import type { ReadinessCheck, ReadinessStatus, SeoReadinessDashboard as SeoReadinessDashboardData } from "@/lib/admin/seo-readiness";

const statusLabels: Record<ReadinessStatus, string> = {
  passed: "Passed",
  warning: "Warning",
  missing: "Missing"
};

const statusClasses: Record<ReadinessStatus, string> = {
  passed: "border-emerald-300 bg-emerald-50 text-emerald-800",
  warning: "border-amber-300 bg-amber-50 text-amber-900",
  missing: "border-red-300 bg-red-50 text-red-800"
};

function ActionLink({ href, children }: { href: string; children: React.ReactNode }) {
  const storefrontOrAssetLink = !href.startsWith("/admin");
  return (
    <Link
      href={href}
      target={storefrontOrAssetLink ? "_blank" : undefined}
      rel={storefrontOrAssetLink ? "noopener noreferrer" : undefined}
      className="inline-flex h-8 items-center rounded-md border px-3 text-xs font-medium hover:bg-muted"
    >
      {children}
    </Link>
  );
}

function CheckItem({ check }: { check: ReadinessCheck }) {
  return (
    <li className="rounded-md border bg-background p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h3 className="font-semibold">{check.title}</h3>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">{check.description}</p>
        </div>
        <span className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${statusClasses[check.status]}`}>
          {statusLabels[check.status]}
        </span>
      </div>
      {check.actionHref || check.secondaryActionHref ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {check.actionHref && check.actionLabel ? <ActionLink href={check.actionHref}>{check.actionLabel}</ActionLink> : null}
          {check.secondaryActionHref && check.secondaryActionLabel ? <ActionLink href={check.secondaryActionHref}>{check.secondaryActionLabel}</ActionLink> : null}
        </div>
      ) : null}
    </li>
  );
}

export function SeoReadinessDashboard({ dashboard }: { dashboard: SeoReadinessDashboardData }) {
  return (
    <section className="space-y-5 rounded-xl border bg-card p-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <h2 className="text-xl font-semibold">SEO 与合规体检</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            汇总站点追踪统计、Cookie 合规、法律页面、搜索引擎提交和技术 SEO 基础配置；这里只读检查，不会自动修复或提交。
          </p>
        </div>
        <div className="rounded-md border bg-background px-4 py-3 text-sm">
          <span className="text-2xl font-semibold">{dashboard.passed}</span>
          <span className="mx-1 text-muted-foreground">/</span>
          <span className="font-semibold">{dashboard.total}</span>
          <span className="ml-2 text-muted-foreground">checks passed</span>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {dashboard.groups.map((group) => (
          <section key={group.id} className="space-y-3 rounded-lg border bg-muted/20 p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-semibold">{group.title}</h3>
              <span className="text-xs text-muted-foreground">
                {group.checks.filter((check) => check.status === "passed").length}/{group.checks.length}
              </span>
            </div>
            <ul className="space-y-3">
              {group.checks.map((check) => (
                <CheckItem key={check.id} check={check} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </section>
  );
}
