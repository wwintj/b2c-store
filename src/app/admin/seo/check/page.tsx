import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { SeoLiveChecksPanel } from "@/components/admin/seo-live-checks-panel";
import { SeoSubnav } from "@/components/admin/seo-subnav";
import { getMediaSeoAuditData } from "@/lib/admin/media-seo-audit";
import { groupSeoChecks, splitActionableSeoChecks } from "@/lib/admin/seo-check-classification";
import { runSeoHealthCheck, type SeoCheckItem, type SeoCheckSeverity } from "@/lib/admin/seo-checker";

type StatusFilter = "actionable" | SeoCheckSeverity | "all";

const severityStyles: Record<SeoCheckSeverity, string> = {
  pass: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  warning: "bg-amber-50 text-amber-700 ring-amber-200",
  error: "bg-red-50 text-red-700 ring-red-200",
  info: "bg-slate-50 text-slate-700 ring-slate-200"
};

const severityLabels: Record<SeoCheckSeverity, string> = {
  pass: "通过",
  warning: "警告",
  error: "错误",
  info: "提示"
};

function normalizeStatus(value?: string): StatusFilter {
  return value === "error" || value === "warning" || value === "pass" || value === "info" || value === "all"
    ? value
    : "actionable";
}

function StatusBadge({ severity }: { severity: SeoCheckSeverity }) {
  return <span className={`rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${severityStyles[severity]}`}>{severityLabels[severity]}</span>;
}

function SummaryCard({ label, value, tone = "" }: { label: string; value: React.ReactNode; tone?: string }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className={`mt-1 text-2xl font-semibold ${tone}`}>{value}</p>
    </div>
  );
}

function ViewTabs({ view }: { view: "site" | "live" }) {
  return (
    <div className="inline-flex flex-wrap rounded-lg border bg-card p-1" aria-label="SEO 检查类型">
      <Link href="/admin/seo/check?view=site" className={`rounded-md px-4 py-2 text-sm font-medium ${view === "site" ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
        配置与内容检查
      </Link>
      <Link href="/admin/seo/check?view=live" className={`rounded-md px-4 py-2 text-sm font-medium ${view === "live" ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
        线上站点验证
      </Link>
    </div>
  );
}

function CheckItem({ item }: { item: SeoCheckItem }) {
  return (
    <li className="rounded-lg border bg-background p-4">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge severity={item.severity} />
        <h3 className="font-medium">{item.title}</h3>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{item.message}</p>
      {item.suggestion ? <p className="mt-1 text-sm text-amber-700">建议：{item.suggestion}</p> : null}
      {item.fixHref || item.href ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {item.fixHref ? (
            <Link href={item.fixHref} className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
              {item.fixLabel || "去处理"}
            </Link>
          ) : null}
          {item.href ? (
            <a href={item.href} target="_blank" rel="noopener noreferrer" className="rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted">
              打开相关页面
            </a>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

function CheckGroups({ items }: { items: SeoCheckItem[] }) {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      {groupSeoChecks(items).map((group) => (
        <section key={group.id} className="rounded-xl border bg-card p-5">
          <h3 className="font-semibold">{group.label}</h3>
          <ul className="mt-3 space-y-3">
            {group.checks.map((item) => <CheckItem key={item.id} item={item} />)}
          </ul>
        </section>
      ))}
    </div>
  );
}

function StatusFilters({ active }: { active: StatusFilter }) {
  const items: Array<{ value: StatusFilter; label: string }> = [
    { value: "actionable", label: "待处理" },
    { value: "error", label: "错误" },
    { value: "warning", label: "警告" },
    { value: "info", label: "提示" },
    { value: "pass", label: "已通过" },
    { value: "all", label: "全部" }
  ];
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item) => (
        <Link
          key={item.value}
          href={`/admin/seo/check?view=site&status=${item.value}`}
          className={`rounded-md border px-3 py-2 text-sm ${active === item.value ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}
        >
          {item.label}
        </Link>
      ))}
    </div>
  );
}

export default async function AdminSeoCheckPage({
  searchParams
}: {
  searchParams: Promise<{ view?: string; status?: string }>;
}) {
  const query = await searchParams;
  const view = query.view === "live" ? "live" : "site";

  if (view === "live") {
    return (
      <AdminShell title="SEO 综合检查" description="验证部署后的公开站点是否真实输出关键 SEO 信号。" callbackUrl="/admin/seo/check?view=live">
        <div className="space-y-6">
          <SeoSubnav active="check" />
          <ViewTabs view="live" />
          <p className="rounded-xl border bg-muted/30 p-4 text-sm leading-6 text-muted-foreground">
            访问当前 Site URL，检查部署后的 sitemap、robots、首页 metadata 和搜索引擎验证是否真实输出。
          </p>
          <SeoLiveChecksPanel />
        </div>
      </AdminShell>
    );
  }

  const [report, media] = await Promise.all([
    runSeoHealthCheck(),
    getMediaSeoAuditData({ pageSize: "1" })
  ]);
  const status = normalizeStatus(query.status);
  const filteredChecks = report.checks.filter((item) => {
    if (status === "all") return true;
    if (status === "actionable") return item.severity === "error" || item.severity === "warning";
    return item.severity === status;
  });
  const actionable = splitActionableSeoChecks(filteredChecks);
  const productIssueCount = report.productIssues.filter((item) => item.issueCount > 0).length;
  const blogIssueCount = report.blogIssues.filter((item) => item.issueCount > 0).length;
  const mediaIssueCount = Object.values(media.summary.issueCounts).reduce((total, count) => total + count, 0);

  return (
    <AdminShell
      title="SEO 综合检查"
      description="集中检查后台 SEO 配置和内容质量，不会自动访问线上网站。"
      callbackUrl="/admin/seo/check"
    >
      <div className="space-y-6">
        <SeoSubnav active="check" />
        <ViewTabs view="site" />

        <p className="rounded-xl border bg-muted/30 p-4 text-sm leading-6 text-muted-foreground">
          读取后台配置和数据库内容，不访问线上网站，用于提前发现站点、产品、Blog 和媒体 SEO 问题。
        </p>

        <section>
          <h2 className="mb-3 text-lg font-semibold">站点 SEO 状态</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard label="站点 SEO 分数" value={`${report.score} / 100`} />
            <SummaryCard label="错误" value={report.errorCount} tone="text-red-600" />
            <SummaryCard label="警告" value={report.warningCount} tone="text-amber-600" />
            <SummaryCard label="已通过" value={report.passCount} tone="text-emerald-700" />
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            仅计算站点配置、抓取、Metadata、多语言和结构化数据检查，不包含产品、Blog 和媒体问题。
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold">内容 SEO 摘要</h2>
          <div className="grid gap-3 md:grid-cols-3">
            <Link href="/admin/products" className="rounded-xl border bg-card p-4 hover:bg-muted/40">
              <p className="font-semibold">产品 SEO</p>
              <p className="mt-2 text-sm text-muted-foreground">{report.productIssues.length} 个公开产品，{productIssueCount} 个需要完善。</p>
              <p className="mt-3 text-sm font-medium text-primary">进入产品管理</p>
            </Link>
            <Link href="/admin/blog/posts" className="rounded-xl border bg-card p-4 hover:bg-muted/40">
              <p className="font-semibold">Blog SEO</p>
              <p className="mt-2 text-sm text-muted-foreground">{report.blogIssues.length} 篇已发布文章，{blogIssueCount} 篇需要完善。</p>
              <p className="mt-3 text-sm font-medium text-primary">进入 Blog 管理</p>
            </Link>
            <Link href="/admin/media/seo-audit" className="rounded-xl border bg-card p-4 hover:bg-muted/40">
              <p className="font-semibold">媒体 SEO</p>
              <p className="mt-2 text-sm text-muted-foreground">{media.summary.totalImages} 张图片，记录到 {mediaIssueCount} 项问题。</p>
              <p className="mt-3 text-sm font-medium text-primary">进入媒体 SEO 检查</p>
            </Link>
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="text-lg font-semibold">状态筛选</h2>
              <p className="mt-1 text-sm text-muted-foreground">默认只显示需要处理的错误和警告。</p>
            </div>
            <StatusFilters active={status} />
          </div>

          {status === "actionable" ? (
            filteredChecks.length ? (
              <div className="space-y-6">
                {actionable.critical.length ? (
                  <section>
                    <h2 className="mb-3 text-lg font-semibold">立即处理</h2>
                    <CheckGroups items={actionable.critical} />
                  </section>
                ) : null}
                {actionable.other.length ? (
                  <section>
                    <h2 className="mb-3 text-lg font-semibold">其他待处理</h2>
                    <CheckGroups items={actionable.other} />
                  </section>
                ) : null}
              </div>
            ) : (
              <p className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">当前没有错误或警告。</p>
            )
          ) : filteredChecks.length ? (
            <CheckGroups items={filteredChecks} />
          ) : (
            <p className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">当前筛选条件下没有检查结果。</p>
          )}
        </section>

        <details className="rounded-xl border bg-card">
          <summary className="cursor-pointer px-5 py-4 text-lg font-semibold">站点统计</summary>
          <dl className="grid gap-4 border-t p-5 text-sm md:grid-cols-3">
            <div><dt className="text-muted-foreground">站点 URL</dt><dd className="mt-1 break-all font-medium">{report.stats.siteUrl}</dd></div>
            <div><dt className="text-muted-foreground">启用语言</dt><dd className="mt-1 font-medium">{report.stats.locales.join(", ")}</dd></div>
            <div><dt className="text-muted-foreground">默认语言</dt><dd className="mt-1 font-medium">{report.stats.defaultLocale}</dd></div>
            <div><dt className="text-muted-foreground">Sitemap 产品</dt><dd className="mt-1 font-medium">{report.stats.sitemapProducts}</dd></div>
            <div><dt className="text-muted-foreground">Sitemap Blog</dt><dd className="mt-1 font-medium">{report.stats.sitemapPosts}</dd></div>
            <div><dt className="text-muted-foreground">多语言 URL 预估</dt><dd className="mt-1 font-medium">{report.stats.multilingualUrlEstimate}</dd></div>
          </dl>
        </details>
      </div>
    </AdminShell>
  );
}
