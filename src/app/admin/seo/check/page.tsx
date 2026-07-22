import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { SeoCheckWorkspaceTabs } from "@/components/admin/seo-check-workspace-tabs";
import { SeoLiveChecksPanel } from "@/components/admin/seo-live-checks-panel";
import { SeoSubnav } from "@/components/admin/seo-subnav";
import { getMediaSeoAuditData } from "@/lib/admin/media-seo-audit";
import {
  groupSeoChecks,
  normalizeSeoAdminModule,
  seoAdminModuleOptions,
  splitActionableSeoChecks,
  type SeoAdminModuleFilter
} from "@/lib/admin/seo-check-classification";
import {
  buildSeoCheckOverview,
  buildSeoSiteCheckHref,
  filterSeoSiteChecks,
  normalizeSeoCheckStatus,
  normalizeSeoCheckView,
  type SeoCheckStatusFilter,
  type SeoOverviewActionItem
} from "@/lib/admin/seo-check-workspace";
import { runSeoHealthCheck, type SeoCheckItem, type SeoCheckSeverity } from "@/lib/admin/seo-checker";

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

const statusOptions: Array<{ value: SeoCheckStatusFilter; label: string }> = [
  { value: "actionable", label: "待处理" },
  { value: "error", label: "错误" },
  { value: "warning", label: "警告" },
  { value: "info", label: "提示" },
  { value: "pass", label: "已通过" },
  { value: "all", label: "全部" }
];

function StatusBadge({ severity }: { severity: SeoCheckSeverity }) {
  return <span className={`rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${severityStyles[severity]}`}>{severityLabels[severity]}</span>;
}

function SummaryCard({ label, value, tone = "", note }: { label: string; value: React.ReactNode; tone?: string; note?: string }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className={`mt-1 text-2xl font-semibold ${tone}`}>{value}</p>
      {note ? <p className="mt-2 text-xs leading-5 text-muted-foreground">{note}</p> : null}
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

function ModuleFilters({ active, status }: { active: SeoAdminModuleFilter; status: SeoCheckStatusFilter }) {
  return (
    <div className="flex flex-wrap gap-2">
      {seoAdminModuleOptions.map((item) => (
        <Link
          key={item.id}
          href={buildSeoSiteCheckHref(status, item.id)}
          aria-current={active === item.id ? "page" : undefined}
          className={`rounded-md border px-3 py-2 text-sm ${active === item.id ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}
        >
          {item.label}
        </Link>
      ))}
    </div>
  );
}

function StatusFilters({ active, moduleFilter }: { active: SeoCheckStatusFilter; moduleFilter: SeoAdminModuleFilter }) {
  return (
    <div className="flex flex-wrap gap-2">
      {statusOptions.map((item) => (
        <Link
          key={item.value}
          href={buildSeoSiteCheckHref(item.value, moduleFilter)}
          aria-current={active === item.value ? "page" : undefined}
          className={`rounded-md border px-3 py-2 text-sm ${active === item.value ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}
        >
          {item.label}
        </Link>
      ))}
    </div>
  );
}

function OverviewActionList({ items }: { items: SeoOverviewActionItem[] }) {
  return (
    <div className="divide-y rounded-xl border bg-card">
      {items.map((item) => (
        <div key={item.id} className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge severity={item.status} />
              <h3 className="font-medium">{item.title}</h3>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">{item.description}</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Link href={item.href} className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
              {item.label}
            </Link>
            {item.externalHref ? (
              <a href={item.externalHref} target="_blank" rel="noopener noreferrer" className="rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted">
                打开相关页面
              </a>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}

function ScopeCard({
  title,
  value,
  detail,
  href,
  action
}: {
  title: string;
  value: string;
  detail: string;
  href: string;
  action: string;
}) {
  return (
    <article className="flex h-full flex-col rounded-xl border bg-card p-4">
      <h3 className="font-semibold">{title}</h3>
      <p className="mt-3 text-2xl font-semibold">{value}</p>
      <p className="mt-2 flex-1 text-sm leading-6 text-muted-foreground">{detail}</p>
      <Link href={href} className="mt-4 w-fit text-sm font-medium text-primary hover:underline">{action}</Link>
    </article>
  );
}

async function OverviewWorkspace() {
  const [report, media] = await Promise.all([
    runSeoHealthCheck(),
    getMediaSeoAuditData({ pageSize: "1" })
  ]);
  const overview = buildSeoCheckOverview(report, media.summary);

  return (
    <AdminShell
      title="SEO 综合检查"
      description="汇总站点、产品、Blog 和媒体 SEO 状态，明确优先处理方向。"
      callbackUrl="/admin/seo/check?view=overview"
    >
      <div className="space-y-6">
        <SeoSubnav active="check" />
        <SeoCheckWorkspaceTabs view="overview" />

        <section>
          <h2 className="mb-3 text-lg font-semibold">SEO 检查总览</h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <SummaryCard
              label="站点 SEO 分数"
              value={`${overview.site.score} / 100`}
              note="只计算站点配置、抓取、Metadata、多语言和结构化数据。"
            />
            <SummaryCard label="站点严重问题" value={overview.site.errors} tone="text-red-600" />
            <SummaryCard label="站点警告" value={overview.site.warnings} tone="text-amber-600" />
            <SummaryCard label="内容待完善" value={overview.contentNeedsWork} tone="text-slate-700" />
          </div>
        </section>

        <section>
          <h2 className="text-lg font-semibold">需要立即处理</h2>
          <p className="mt-1 text-sm text-muted-foreground">优先展示可能影响抓取、收录、Canonical 或主要内容完整性的问题。</p>
          <div className="mt-3">
            {overview.urgentItems.length ? (
              <OverviewActionList items={overview.urgentItems} />
            ) : (
              <div className="rounded-xl border bg-emerald-50 p-4 text-sm text-emerald-700">
                <p>当前没有需要立即处理的 SEO 问题。</p>
                <div className="mt-3 flex flex-wrap gap-3">
                  <Link href="/admin/seo/check?view=site" className="font-medium underline">查看完整站点检查</Link>
                  <Link href="/admin/seo/check?view=live" className="font-medium underline">运行线上验证</Link>
                </div>
              </div>
            )}
          </div>
        </section>

        <section>
          <h2 className="text-lg font-semibold">SEO 检查范围</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <ScopeCard
              title="站点 SEO"
              value={`${overview.site.score} / 100`}
              detail={`错误 ${overview.site.errors} 项，警告 ${overview.site.warnings} 项。`}
              href="/admin/seo/check?view=site"
              action="查看站点检查"
            />
            <ScopeCard
              title="产品 SEO"
              value={`${overview.products.needsWork} / ${overview.products.total}`}
              detail={`${overview.products.total} 个公开产品，${overview.products.needsWork} 个需要完善。`}
              href="/admin/products"
              action="管理产品"
            />
            <ScopeCard
              title="Blog SEO"
              value={`${overview.blog.needsWork} / ${overview.blog.total}`}
              detail={`${overview.blog.total} 篇已发布文章，${overview.blog.needsWork} 篇需要完善。`}
              href="/admin/blog/posts"
              action="管理 Blog"
            />
            <ScopeCard
              title="媒体 SEO"
              value={`${overview.media.issueCount} 项`}
              detail={`${overview.media.total} 张图片，当前审计记录到 ${overview.media.issueCount} 项问题。`}
              href="/admin/media/seo-audit"
              action="修复媒体 SEO"
            />
          </div>
        </section>

        <section>
          <h2 className="text-lg font-semibold">建议下一步</h2>
          <div className="mt-3"><OverviewActionList items={overview.nextSteps} /></div>
        </section>

        <details className="rounded-xl border bg-card">
          <summary className="cursor-pointer px-5 py-4 font-semibold">检查范围说明</summary>
          <div className="space-y-2 border-t p-5 text-sm leading-6 text-muted-foreground">
            <p>检查概览汇总站点配置、产品、Blog 和媒体 SEO 状态。</p>
            <p>站点检查读取后台配置和数据库，不访问线上网站。</p>
            <p>线上验证只在管理员点击运行后访问当前 Site URL。</p>
          </div>
        </details>
      </div>
    </AdminShell>
  );
}

async function SiteWorkspace({ query }: { query: { status?: string; module?: string } }) {
  const report = await runSeoHealthCheck();
  const status = normalizeSeoCheckStatus(query.status);
  const moduleFilter = normalizeSeoAdminModule(query.module);
  const hasExplicitFilters = query.status !== undefined || query.module !== undefined;
  const filteredChecks = filterSeoSiteChecks(report.checks, status, moduleFilter);
  const defaultActionable = splitActionableSeoChecks(filterSeoSiteChecks(report.checks, "actionable", "all"));
  const emptyText = status === "pass" ? "当前模块没有已通过的检查项。" : "当前筛选条件下没有检查结果。";

  return (
    <AdminShell
      title="SEO 综合检查"
      description="检查后台站点配置、抓取、Metadata、多语言和结构化数据。"
      callbackUrl={buildSeoSiteCheckHref(status, moduleFilter)}
    >
      <div className="space-y-6">
        <SeoSubnav active="check" />
        <SeoCheckWorkspaceTabs view="site" />

        <section>
          <h2 className="mb-3 text-lg font-semibold">站点 SEO 状态</h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <SummaryCard label="站点 SEO 分数" value={`${report.score} / 100`} />
            <SummaryCard label="错误" value={report.errorCount} tone="text-red-600" />
            <SummaryCard label="警告" value={report.warningCount} tone="text-amber-600" />
            <SummaryCard label="已通过" value={report.passCount} tone="text-emerald-700" />
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            仅计算站点配置、抓取、Metadata、多语言和结构化数据。
          </p>
        </section>

        {!hasExplicitFilters ? (
          <section>
            <h2 className="mb-3 text-lg font-semibold">立即处理</h2>
            {defaultActionable.critical.length ? (
              <CheckGroups items={defaultActionable.critical} />
            ) : (
              <p className="rounded-xl border bg-emerald-50 p-4 text-sm text-emerald-700">当前没有需要立即处理的站点 SEO 问题。</p>
            )}
          </section>
        ) : null}

        <section>
          <h2 className="text-lg font-semibold">检查模块</h2>
          <p className="mt-1 text-sm text-muted-foreground">按站点 SEO 职责查看配置和抓取规则。</p>
          <div className="mt-3"><ModuleFilters active={moduleFilter} status={status} /></div>
        </section>

        <section>
          <h2 className="text-lg font-semibold">查看范围</h2>
          <p className="mt-1 text-sm text-muted-foreground">默认只显示需要处理的错误和警告。</p>
          <div className="mt-3"><StatusFilters active={status} moduleFilter={moduleFilter} /></div>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold">{hasExplicitFilters ? "检查结果" : "其他待处理"}</h2>
          {hasExplicitFilters ? (
            filteredChecks.length ? <CheckGroups items={filteredChecks} /> : <p className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">{emptyText}</p>
          ) : defaultActionable.other.length ? (
            <CheckGroups items={defaultActionable.other} />
          ) : (
            <p className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">当前没有其他待处理的站点 SEO 问题。</p>
          )}
        </section>

        <details className="rounded-xl border bg-card">
          <summary className="cursor-pointer px-5 py-4 text-lg font-semibold">技术信息</summary>
          <div className="border-t p-5">
            <p className="mb-4 text-sm text-muted-foreground">这些数据用于排查 Sitemap 和多语言 URL 范围，不代表 SEO 检查结果。</p>
            <dl className="grid gap-4 text-sm md:grid-cols-3">
              <div><dt className="text-muted-foreground">站点 URL</dt><dd className="mt-1 break-all font-medium">{report.stats.siteUrl}</dd></div>
              <div><dt className="text-muted-foreground">启用语言</dt><dd className="mt-1 font-medium">{report.stats.locales.join(", ")}</dd></div>
              <div><dt className="text-muted-foreground">默认语言</dt><dd className="mt-1 font-medium">{report.stats.defaultLocale}</dd></div>
              <div><dt className="text-muted-foreground">Sitemap 产品</dt><dd className="mt-1 font-medium">{report.stats.sitemapProducts}</dd></div>
              <div><dt className="text-muted-foreground">Sitemap Blog</dt><dd className="mt-1 font-medium">{report.stats.sitemapPosts}</dd></div>
              <div><dt className="text-muted-foreground">多语言 URL 预估</dt><dd className="mt-1 font-medium">{report.stats.multilingualUrlEstimate}</dd></div>
            </dl>
          </div>
        </details>
      </div>
    </AdminShell>
  );
}

function LiveWorkspace() {
  return (
    <AdminShell
      title="SEO 综合检查"
      description="手动验证部署后的公开站点是否真实输出关键 SEO 信号。"
      callbackUrl="/admin/seo/check?view=live"
    >
      <div className="space-y-6">
        <SeoSubnav active="check" />
        <SeoCheckWorkspaceTabs view="live" />
        <SeoLiveChecksPanel />
      </div>
    </AdminShell>
  );
}

export default async function AdminSeoCheckPage({
  searchParams
}: {
  searchParams: Promise<{ view?: string; status?: string; module?: string }>;
}) {
  const query = await searchParams;
  const view = normalizeSeoCheckView(query.view);

  if (view === "live") return <LiveWorkspace />;
  if (view === "site") return <SiteWorkspace query={query} />;
  return <OverviewWorkspace />;
}
