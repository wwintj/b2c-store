import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { runSeoHealthCheck, type SeoCheckItem, type SeoCheckSeverity } from "@/lib/admin/seo-checker";

const severityStyles: Record<SeoCheckSeverity, string> = {
  pass: "bg-green-50 text-green-700 ring-green-200",
  warning: "bg-amber-50 text-amber-700 ring-amber-200",
  error: "bg-red-50 text-red-700 ring-red-200",
  info: "bg-slate-50 text-slate-700 ring-slate-200"
};

const severityLabels: Record<SeoCheckSeverity, string> = {
  pass: "通過",
  warning: "警告",
  error: "錯誤",
  info: "提示"
};

function StatusBadge({ severity }: { severity: SeoCheckSeverity }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${severityStyles[severity]}`}>
      {severityLabels[severity]}
    </span>
  );
}

function SectionCard({
  title,
  children
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border bg-card p-5">
      <h2 className="text-xl font-semibold">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function CheckList({ items }: { items: SeoCheckItem[] }) {
  return (
    <div className="divide-y rounded-md border">
      {items.map((item, index) => (
        <div key={`${item.module}-${item.title}-${index}`} className="grid gap-3 p-4 md:grid-cols-[7rem_minmax(0,1fr)]">
          <div>
            <StatusBadge severity={item.severity} />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted-foreground">{item.module}</span>
              <h3 className="font-medium">{item.title}</h3>
            </div>
            <p className="text-sm text-muted-foreground">{item.message}</p>
            {item.suggestion ? (
              <p className="text-sm text-amber-700">建議：{item.suggestion}</p>
            ) : null}
            {item.href ? (
              <a href={item.href} target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:underline">
                打開相關連結
              </a>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}

function groupedChecks(items: SeoCheckItem[]) {
  return Object.entries(
    items.reduce<Record<string, SeoCheckItem[]>>((groups, item) => {
      groups[item.module] = groups[item.module] || [];
      groups[item.module].push(item);
      return groups;
    }, {})
  );
}

export default async function AdminSeoCheckPage() {
  const report = await runSeoHealthCheck();

  return (
    <AdminShell
      title="SEO 檢查"
      description="檢查 sitemap、robots、metadata、canonical、Open Graph、結構化數據和常見 SEO 問題。"
      callbackUrl="/admin/seo/check"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap gap-3">
          <Link href="/admin/seo" className="rounded-md border px-4 py-2 text-sm hover:bg-muted">
            返回 SEO 設置
          </Link>
          <a href={report.stats.sitemapUrl} target="_blank" rel="noopener noreferrer" className="rounded-md border px-4 py-2 text-sm hover:bg-muted">
            打開 sitemap.xml
          </a>
          <a href={report.stats.robotsUrl} target="_blank" rel="noopener noreferrer" className="rounded-md border px-4 py-2 text-sm hover:bg-muted">
            打開 robots.txt
          </a>
          <Link href="/admin/products" className="rounded-md border px-4 py-2 text-sm hover:bg-muted">
            查看產品列表
          </Link>
          <Link href="/admin/blog/posts" className="rounded-md border px-4 py-2 text-sm hover:bg-muted">
            查看 Blog 管理
          </Link>
        </div>

        <section className="grid gap-4 md:grid-cols-4">
          <div className="rounded-xl border bg-card p-5">
            <p className="text-sm text-muted-foreground">SEO 健康分數</p>
            <p className="mt-2 text-4xl font-semibold">{report.score} / 100</p>
          </div>
          <div className="rounded-xl border bg-card p-5">
            <p className="text-sm text-muted-foreground">錯誤</p>
            <p className="mt-2 text-3xl font-semibold text-red-600">{report.errorCount}</p>
          </div>
          <div className="rounded-xl border bg-card p-5">
            <p className="text-sm text-muted-foreground">警告</p>
            <p className="mt-2 text-3xl font-semibold text-amber-600">{report.warningCount}</p>
          </div>
          <div className="rounded-xl border bg-card p-5">
            <p className="text-sm text-muted-foreground">通過</p>
            <p className="mt-2 text-3xl font-semibold text-green-700">{report.passCount}</p>
          </div>
        </section>

        <SectionCard title="站點統計">
          <dl className="grid gap-4 text-sm md:grid-cols-3">
            <div>
              <dt className="text-muted-foreground">Site URL</dt>
              <dd className="mt-1 font-medium">{report.stats.siteUrl}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">支持語言</dt>
              <dd className="mt-1 font-medium">{report.stats.locales.join(", ")}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">默認無前綴語言</dt>
              <dd className="mt-1 font-medium">{report.stats.defaultLocale}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">公開商品 / sitemap 商品</dt>
              <dd className="mt-1 font-medium">{report.stats.publicProducts} / {report.stats.sitemapProducts}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">已發布 Blog / sitemap Blog</dt>
              <dd className="mt-1 font-medium">{report.stats.publishedPosts} / {report.stats.sitemapPosts}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">多語言 URL 預估</dt>
              <dd className="mt-1 font-medium">{report.stats.multilingualUrlEstimate}</dd>
            </div>
          </dl>
        </SectionCard>

        <SectionCard title="問題列表與修復建議">
          {report.issues.length ? (
            <CheckList items={report.issues} />
          ) : (
            <p className="rounded-md border bg-muted/30 p-4 text-sm text-muted-foreground">
              暫未發現錯誤或警告。
            </p>
          )}
        </SectionCard>

        <div className="grid gap-6 xl:grid-cols-2">
          {groupedChecks(report.checks).map(([module, items]) => (
            <SectionCard key={module} title={module}>
              <CheckList items={items} />
            </SectionCard>
          ))}
        </div>

        <SectionCard title="產品 SEO 問題">
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-4 py-3">商品名稱</th>
                  <th className="px-4 py-3">Slug</th>
                  <th className="px-4 py-3">SEO 狀態</th>
                  <th className="px-4 py-3">問題數</th>
                  <th className="px-4 py-3">建議</th>
                  <th className="px-4 py-3">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {report.productIssues.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-3 font-medium">{item.title}</td>
                    <td className="px-4 py-3 text-muted-foreground">{item.slug}</td>
                    <td className="px-4 py-3">{item.status}</td>
                    <td className="px-4 py-3">{item.issueCount}</td>
                    <td className="px-4 py-3 text-muted-foreground">{item.suggestions.join("；") || "暫無"}</td>
                    <td className="space-x-3 px-4 py-3">
                      {item.viewHref ? <Link href={item.viewHref} className="text-primary hover:underline">查看</Link> : null}
                      {item.editHref ? <Link href={item.editHref} className="text-primary hover:underline">編輯</Link> : null}
                    </td>
                  </tr>
                ))}
                {report.productIssues.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-muted-foreground">目前沒有公開商品。</td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard title="Blog SEO 問題">
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-4 py-3">文章標題</th>
                  <th className="px-4 py-3">Slug</th>
                  <th className="px-4 py-3">SEO 狀態</th>
                  <th className="px-4 py-3">問題數</th>
                  <th className="px-4 py-3">建議</th>
                  <th className="px-4 py-3">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {report.blogIssues.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-3 font-medium">{item.title}</td>
                    <td className="px-4 py-3 text-muted-foreground">{item.slug}</td>
                    <td className="px-4 py-3">{item.status}</td>
                    <td className="px-4 py-3">{item.issueCount}</td>
                    <td className="px-4 py-3 text-muted-foreground">{item.suggestions.join("；") || "暫無"}</td>
                    <td className="space-x-3 px-4 py-3">
                      {item.viewHref ? <Link href={item.viewHref} className="text-primary hover:underline">查看</Link> : null}
                      {item.editHref ? <Link href={item.editHref} className="text-primary hover:underline">編輯</Link> : null}
                    </td>
                  </tr>
                ))}
                {report.blogIssues.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-muted-foreground">目前沒有已發布 Blog。</td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>
    </AdminShell>
  );
}
