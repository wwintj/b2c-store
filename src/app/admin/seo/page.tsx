import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { SeoSubnav } from "@/components/admin/seo-subnav";
import { getMediaSeoAuditData } from "@/lib/admin/media-seo-audit";
import { prioritizeSeoChecks, simplifySeoAdminText } from "@/lib/admin/seo-admin-ui";
import { runSeoHealthCheck, type SeoCheckItem } from "@/lib/admin/seo-checker";
import { getSearchEngineSubmissionSettings } from "@/lib/seo/search-engine-submission-settings";
import { getUrlLifecycleSettings } from "@/lib/seo/url-lifecycle-settings";
import { getGoogleIntegrationsSettings } from "@/lib/settings/google-integrations-settings";

type ModuleStatus = "正常" | "需要注意" | "未完成";

const statusClass: Record<ModuleStatus, string> = {
  "正常": "bg-emerald-50 text-emerald-700 ring-emerald-200",
  "需要注意": "bg-amber-50 text-amber-700 ring-amber-200",
  "未完成": "bg-red-50 text-red-700 ring-red-200"
};

function moduleStatus(items: SeoCheckItem[]): ModuleStatus {
  if (items.some((item) => item.severity === "error")) return "未完成";
  if (items.some((item) => item.severity === "warning")) return "需要注意";
  return "正常";
}

function SummaryCard({ label, value, tone = "" }: { label: string; value: React.ReactNode; tone?: string }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className={`mt-1 text-2xl font-semibold ${tone}`}>{value}</p>
    </div>
  );
}

function ModuleCard({ title, status, description, href }: { title: string; status: ModuleStatus; description: string; href: string }) {
  return (
    <Link href={href} className="rounded-xl border bg-card p-4 transition-colors hover:bg-muted/40">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-semibold">{title}</h3>
        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${statusClass[status]}`}>{status}</span>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{description}</p>
    </Link>
  );
}

function issueHref(item: SeoCheckItem) {
  return item.fixHref || "/admin/seo/check";
}

export default async function AdminSeoOverviewPage() {
  const [report, google, search, lifecycle, media] = await Promise.all([
    runSeoHealthCheck(),
    getGoogleIntegrationsSettings(),
    getSearchEngineSubmissionSettings(),
    getUrlLifecycleSettings(),
    getMediaSeoAuditData({ pageSize: "1" })
  ]);
  const matches = (pattern: RegExp) => report.checks.filter((item) => pattern.test(item.module));
  const searchConfigured = Boolean(
    google.searchConsole.verificationCode
    || search.verification.bing
    || search.verification.yandex
    || search.verification.baidu
    || (search.indexNow.enabled && search.indexNow.key)
  );
  const priorityIssues = prioritizeSeoChecks(report.issues).slice(0, 5);
  const productsNeedingWork = report.productIssues.filter((item) => item.issueCount > 0).length;
  const postsNeedingWork = report.blogIssues.filter((item) => item.issueCount > 0).length;
  const mediaIssueCount = Object.values(media.summary.issueCounts).reduce((total, count) => total + count, 0);

  return (
    <AdminShell
      title="SEO 概览"
      description="集中查看站点 SEO 健康状态、优先问题和各管理模块入口。"
      callbackUrl="/admin/seo"
    >
      <div className="space-y-6">
        <SeoSubnav active="overview" />

        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard label="站点 SEO 分数" value={`${report.score} / 100`} />
          <SummaryCard label="错误" value={report.errorCount} tone="text-red-600" />
          <SummaryCard label="警告" value={report.warningCount} tone="text-amber-600" />
          <SummaryCard label="通过" value={report.passCount} tone="text-emerald-700" />
        </section>
        <p className="text-sm text-muted-foreground">
          站点 SEO 分数仅计算站点配置、抓取、Metadata、多语言和结构化数据检查，不包含产品、Blog 和媒体问题。
        </p>

        <section className="rounded-xl border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">优先处理</h2>
              <p className="mt-1 text-sm text-muted-foreground">最多显示 5 项，错误优先于警告。</p>
            </div>
            <Link href="/admin/seo/check?view=site&status=actionable" className="text-sm font-medium text-primary hover:underline">
              查看完整检查
            </Link>
          </div>
          {priorityIssues.length ? (
            <div className="mt-4 divide-y rounded-lg border">
              {priorityIssues.map((item, index) => (
                <div key={`${item.module}-${item.title}-${index}`} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-medium">{simplifySeoAdminText(item.title)}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{simplifySeoAdminText(item.message)}</p>
                  </div>
                  <Link href={issueHref(item)} className="shrink-0 text-sm font-medium text-primary hover:underline">去处理</Link>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 rounded-lg border bg-emerald-50 p-4 text-sm text-emerald-700">当前没有错误或警告。</p>
          )}
        </section>

        <section>
          <h2 className="text-lg font-semibold">SEO 管理模块</h2>
          <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            <ModuleCard title="基础元数据" status={moduleStatus(matches(/基础设置|Metadata|Canonical|Open Graph|多语言 SEO/))} description="站点域名、默认标题、描述、Canonical 与多语言。" href="/admin/seo/settings" />
            <ModuleCard title="Sitemap" status={moduleStatus(matches(/^Sitemap$/))} description={`${report.stats.sitemapProducts} 个产品、${report.stats.sitemapPosts} 篇文章进入 Sitemap。`} href="/admin/seo/settings" />
            <ModuleCard title="抓取与索引" status={moduleStatus(matches(/Robots|隐私页 noindex/))} description="检查 robots.txt、noindex 和公开页面收录开关。" href="/admin/seo/settings" />
            <ModuleCard title="结构化数据" status={moduleStatus(matches(/结构化数据/))} description="检查 Product、Organization、Website 等 JSON-LD。" href="/admin/seo/settings" />
            <ModuleCard title="搜索引擎" status={searchConfigured ? "正常" : "需要注意"} description={searchConfigured ? "已配置至少一种验证或 IndexNow。" : "尚未配置搜索引擎验证或 IndexNow。"} href="/admin/seo/search-engines" />
            <ModuleCard title="URL 管理" status="正常" description={`已保存 ${lifecycle.rules.length} 条重定向或 Gone 规则。`} href="/admin/seo/url-lifecycle" />
          </div>
        </section>

        <section className="grid gap-3 md:grid-cols-3">
          <Link href="/admin/products" className="rounded-xl border bg-card p-4 hover:bg-muted/40">
            <p className="font-semibold">产品 SEO</p>
            <p className="mt-2 text-sm text-muted-foreground">{report.productIssues.length} 个公开产品，{productsNeedingWork} 个需要完善。</p>
          </Link>
          <Link href="/admin/blog/posts" className="rounded-xl border bg-card p-4 hover:bg-muted/40">
            <p className="font-semibold">Blog SEO</p>
            <p className="mt-2 text-sm text-muted-foreground">{report.blogIssues.length} 篇已发布文章，{postsNeedingWork} 篇需要完善。</p>
          </Link>
          <Link href="/admin/media/seo-audit" className="rounded-xl border bg-card p-4 hover:bg-muted/40">
            <p className="font-semibold">媒体 SEO</p>
            <p className="mt-2 text-sm text-muted-foreground">{media.summary.totalImages} 张图片，当前检查记录到 {mediaIssueCount} 项问题。</p>
          </Link>
        </section>

        <section className="rounded-xl border bg-card p-5">
          <h2 className="text-lg font-semibold">快速入口</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href="/admin/seo/settings" className="rounded-md border px-3 py-2 text-sm hover:bg-muted">站点 SEO 设置</Link>
            <Link href="/admin/seo/check?view=site" className="rounded-md border px-3 py-2 text-sm hover:bg-muted">配置与内容检查</Link>
            <Link href="/admin/seo/check?view=live" className="rounded-md border px-3 py-2 text-sm hover:bg-muted">线上站点验证</Link>
            <a href={report.stats.sitemapUrl} target="_blank" rel="noopener noreferrer" className="rounded-md border px-3 py-2 text-sm hover:bg-muted">打开 sitemap.xml</a>
            <a href={report.stats.robotsUrl} target="_blank" rel="noopener noreferrer" className="rounded-md border px-3 py-2 text-sm hover:bg-muted">打开 robots.txt</a>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            GA4：{google.analytics.enabled && google.analytics.measurementId ? "已启用" : "未配置（可选，不影响站点 SEO 分数）"}
          </p>
        </section>
      </div>
    </AdminShell>
  );
}
