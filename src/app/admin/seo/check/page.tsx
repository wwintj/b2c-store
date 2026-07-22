import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { SeoLiveChecksPanel } from "@/components/admin/seo-live-checks-panel";
import { SeoSubnav } from "@/components/admin/seo-subnav";
import { getMediaSeoAuditData } from "@/lib/admin/media-seo-audit";
import { prioritizeSeoChecks, simplifySeoAdminText } from "@/lib/admin/seo-admin-ui";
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
    <div className="inline-flex rounded-lg border bg-card p-1" aria-label="SEO 检查类型">
      <Link href="/admin/seo/check?view=site" className={`rounded-md px-4 py-2 text-sm font-medium ${view === "site" ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
        站内 SEO 检查
      </Link>
      <Link href="/admin/seo/check?view=live" className={`rounded-md px-4 py-2 text-sm font-medium ${view === "live" ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
        真实访问验证
      </Link>
    </div>
  );
}

function CheckItem({ item }: { item: SeoCheckItem }) {
  const content = (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge severity={item.severity} />
        <h3 className="font-medium">{simplifySeoAdminText(item.title)}</h3>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{simplifySeoAdminText(item.message)}</p>
      {item.suggestion ? <p className="mt-1 text-sm text-amber-700">建议：{simplifySeoAdminText(item.suggestion)}</p> : null}
    </>
  );

  return (
    <li className="rounded-lg border bg-background p-4">
      {content}
      {item.href ? (
        <a href={item.href} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-sm text-primary hover:underline">
          打开相关页面
        </a>
      ) : null}
    </li>
  );
}

function groupedChecks(items: SeoCheckItem[]) {
  return Object.entries(items.reduce<Record<string, SeoCheckItem[]>>((groups, item) => {
    (groups[item.module] ??= []).push(item);
    return groups;
  }, {}));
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
      <AdminShell title="SEO 综合检查" description="按需运行公开站点真实访问验证。" callbackUrl="/admin/seo/check?view=live">
        <div className="space-y-6">
          <SeoSubnav active="check" />
          <ViewTabs view="live" />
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
  const priorityIssues = prioritizeSeoChecks(report.issues).slice(0, 5);
  const productIssueCount = report.productIssues.filter((item) => item.issueCount > 0).length;
  const blogIssueCount = report.blogIssues.filter((item) => item.issueCount > 0).length;
  const mediaIssueCount = Object.values(media.summary.issueCounts).reduce((total, count) => total + count, 0);

  return (
    <AdminShell
      title="SEO 综合检查"
      description="检查站内配置、Sitemap、抓取规则、元数据与结构化数据，不会发起外部请求。"
      callbackUrl="/admin/seo/check"
    >
      <div className="space-y-6">
        <SeoSubnav active="check" />
        <ViewTabs view="site" />

        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard label="SEO 健康分数" value={`${report.score} / 100`} />
          <SummaryCard label="错误" value={report.errorCount} tone="text-red-600" />
          <SummaryCard label="警告" value={report.warningCount} tone="text-amber-600" />
          <SummaryCard label="通过" value={report.passCount} tone="text-emerald-700" />
        </section>

        <section className="rounded-xl border bg-card p-5">
          <h2 className="text-lg font-semibold">优先处理</h2>
          {priorityIssues.length ? (
            <ul className="mt-4 grid gap-3 lg:grid-cols-2">
              {priorityIssues.map((item, index) => <CheckItem key={`${item.module}-${item.title}-${index}`} item={item} />)}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">当前没有错误或警告。</p>
          )}
        </section>

        <section className="space-y-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-lg font-semibold">检查结果</h2>
              <p className="mt-1 text-sm text-muted-foreground">默认只显示需要处理的错误和警告。</p>
            </div>
            <StatusFilters active={status} />
          </div>
          {filteredChecks.length ? (
            <div className="grid gap-4 xl:grid-cols-2">
              {groupedChecks(filteredChecks).map(([module, items]) => {
                const passed = items.filter((item) => item.severity === "pass");
                const visible = items.filter((item) => item.severity !== "pass");
                return (
                  <section key={module} className="rounded-xl border bg-card p-5">
                    <h3 className="font-semibold">{simplifySeoAdminText(module)}</h3>
                    {visible.length ? <ul className="mt-3 space-y-3">{visible.map((item, index) => <CheckItem key={`${item.title}-${index}`} item={item} />)}</ul> : null}
                    {passed.length ? (
                      <details className="mt-3 rounded-lg border bg-muted/20">
                        <summary className="cursor-pointer px-4 py-3 text-sm font-medium">已通过（{passed.length}）</summary>
                        <ul className="space-y-3 border-t p-3">{passed.map((item, index) => <CheckItem key={`${item.title}-${index}`} item={item} />)}</ul>
                      </details>
                    ) : null}
                  </section>
                );
              })}
            </div>
          ) : (
            <p className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">当前筛选条件下没有检查结果。</p>
          )}
        </section>

        <section className="grid gap-3 md:grid-cols-3">
          <Link href="/admin/products" className="rounded-xl border bg-card p-4 hover:bg-muted/40">
            <p className="font-semibold">产品 SEO 摘要</p>
            <p className="mt-2 text-sm text-muted-foreground">{report.productIssues.length} 个公开产品，{productIssueCount} 个需要完善。</p>
          </Link>
          <Link href="/admin/blog/posts" className="rounded-xl border bg-card p-4 hover:bg-muted/40">
            <p className="font-semibold">Blog SEO 摘要</p>
            <p className="mt-2 text-sm text-muted-foreground">{report.blogIssues.length} 篇已发布文章，{blogIssueCount} 篇需要完善。</p>
          </Link>
          <Link href="/admin/media/seo-audit" className="rounded-xl border bg-card p-4 hover:bg-muted/40">
            <p className="font-semibold">媒体 SEO 摘要</p>
            <p className="mt-2 text-sm text-muted-foreground">{media.summary.totalImages} 张图片，记录到 {mediaIssueCount} 项问题。</p>
          </Link>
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
