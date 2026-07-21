/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { MediaSeoAuditRefreshButton } from "@/components/admin/media-seo-audit-refresh-button";
import { MediaSeoAuditResultCard } from "@/components/admin/media-seo-audit-result-card";
import { MediaSeoUsageContexts } from "@/components/admin/media-seo-usage-contexts";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/routing";
import { getMediaSeoAuditData } from "@/lib/admin/media-seo-audit";
import {
  buildMediaSeoAuditHref,
  buildMediaSeoAuditResultsHref,
  buildMediaSeoAuditReturnTo,
  countActiveMediaSeoAdvancedFilters,
  hasActiveMediaSeoAdvancedFilters,
  mediaSeoIssueLabel,
  mediaSeoIssueOptions,
  mediaSeoSourceLabel,
  mediaSeoStatusLabel,
  toggleMediaSeoAuditFilter
} from "@/lib/admin/media-seo-audit-ui";
import type { MediaSeoIssueSeverity, MediaSeoIssueType, MediaSeoStatus } from "@/lib/media-seo-quality";

const localeLabels: Record<Locale, string> = { en: "English", zh: "中文", es: "Español", fr: "Français", ru: "Русский", ar: "العربية" };
const sortLabels = { worst: "问题最严重", best: "质量最好", newest: "最新创建", oldest: "最早创建", largest: "文件最大", smallest: "文件最小" } as const;
const quickIssues: Array<{ issue: MediaSeoIssueType; label: string }> = [
  { issue: "missing-alt", label: "缺少 ALT" },
  { issue: "missing-title", label: "缺少标题" },
  { issue: "missing-description", label: "缺少描述" },
  { issue: "bad-file-name", label: "真实文件名问题" },
  { issue: "large-file", label: "原图过大" }
];

function formatFileSize(size: number | null) {
  if (typeof size !== "number" || !Number.isFinite(size) || size < 0) return "未知";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function scoreClass(status: MediaSeoStatus) {
  if (status === "good") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (status === "poor") return "border-red-200 bg-red-50 text-red-700";
  return "border-amber-200 bg-amber-50 text-amber-700";
}

function issueClass(severity: MediaSeoIssueSeverity) {
  if (severity === "failed") return "border-red-200 bg-red-50 text-red-700";
  if (severity === "warning") return "border-amber-200 bg-amber-50 text-amber-700";
  return "border-slate-200 bg-slate-50 text-slate-600";
}

function pageWindow(page: number, totalPages: number) {
  const start = Math.max(1, page - 2);
  const end = Math.min(totalPages, page + 2);
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

function StatCard({ label, value, href, active = false, disabled = false, tone = "", description }: { label: string; value: number | string; href?: string; active?: boolean; disabled?: boolean; tone?: string; description?: string }) {
  const content = <><div className="flex items-start justify-between gap-2"><p className="text-xs text-muted-foreground">{label}</p>{active ? <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-medium text-primary-foreground">已筛选</span> : null}</div><p className={`mt-2 text-2xl font-semibold ${tone}`}>{value}</p>{description ? <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{description}</p> : null}</>;
  const className = `rounded-md border bg-card p-4 ${active ? "border-primary ring-1 ring-primary/30" : ""}`;
  if (href && !disabled) {
    return <Link href={href} aria-current={active ? "page" : undefined} aria-label={`${label}：${value}${active ? "，当前已筛选，再次点击取消" : "，点击筛选结果"}`} className={`${className} transition hover:border-primary hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`}>{content}</Link>;
  }
  return <div aria-disabled={disabled || undefined} title={description} className={`${className} ${disabled ? "cursor-not-allowed opacity-50" : ""}`}>{content}</div>;
}

function detailHref(id: string, returnTo: string) {
  return `/admin/media/images/${encodeURIComponent(id)}?returnTo=${encodeURIComponent(returnTo)}`;
}

export default async function AdminMediaSeoAuditPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const query = await searchParams;
  const data = await getMediaSeoAuditData(query);
  const filters = data.filters;
  const returnTo = buildMediaSeoAuditReturnTo(filters);
  const hasBaseFilters = Boolean(filters.q || filters.productId || filters.source !== "all");
  const hasAdvancedFilters = hasActiveMediaSeoAdvancedFilters(filters);
  const advancedFilterCount = countActiveMediaSeoAdvancedFilters(filters);
  const clearFiltersHref = buildMediaSeoAuditResultsHref(filters, {
    q: "",
    productId: "",
    source: "all",
    status: "all",
    issue: "all",
    delivery: "all",
    sort: "worst",
    page: 1,
    pageSize: 20,
    open: ""
  });
  const activeFilterLabels = [
    filters.q ? `搜索：${filters.q}` : "",
    filters.productId ? `商品：${data.productOptions.find((option) => option.productId === filters.productId)?.productTitle ?? filters.productId}` : "",
    filters.source !== "all" ? `来源：${filters.source === "mixed" ? "多场景" : mediaSeoSourceLabel(filters.source)}` : "",
    filters.status !== "all" ? `状态：${mediaSeoStatusLabel(filters.status)}` : "",
    filters.issue !== "all" ? `问题：${mediaSeoIssueLabel(filters.issue)}` : "",
    filters.delivery !== "all" ? `交付：${filters.delivery === "optimized" ? "已优化" : filters.delivery === "incomplete" ? "不完整" : "缺失"}` : "",
    `语言：${localeLabels[filters.locale]}`,
    `排序：${sortLabels[filters.sort]}`,
    filters.pageSize !== 20 ? `每页：${filters.pageSize}` : ""
  ].filter(Boolean);

  return (
    <AdminShell
      title="图片 SEO 检查与修复"
      description="检查图片内容信息、文件质量和响应式交付状态，并修复各语言下的图片 SEO。"
      callbackUrl={returnTo}
      actions={(
        <div className="flex flex-wrap gap-2">
          <MediaSeoAuditRefreshButton />
          <Button asChild variant="outline"><Link href="/admin/media">返回媒体文件</Link></Button>
        </div>
      )}
    >
      <div className="space-y-6">
        <p className="rounded-md border bg-muted/20 p-3 text-xs text-muted-foreground">
          重新计算会读取数据库和已保存的媒体元数据并更新评分，不扫描磁盘、不读取图片二进制，也不会调用 AI。
        </p>

        <section aria-labelledby="media-seo-core-stats">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <div><h2 id="media-seo-core-stats" className="font-semibold">核心统计</h2><p className="mt-1 text-xs text-muted-foreground">统计受搜索、商品、来源和检查语言影响，不受状态、问题、交付与分页影响。</p></div>
            {hasBaseFilters ? <span className="text-xs text-primary">当前为筛选范围统计</span> : null}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <StatCard label="图片总数" value={data.summary.totalImages} active={filters.status === "all" && filters.issue === "all" && filters.delivery === "all"} disabled={data.summary.totalImages === 0} href={buildMediaSeoAuditResultsHref(filters, { status: "all", issue: "all", delivery: "all", page: 1, open: "" })} description="当前搜索、商品、来源和语言范围内的全部图片" />
            <StatCard label="平均分" value={data.summary.averageScore} description="当前范围平均质量分" />
            <StatCard label="较差" value={data.summary.statusCounts.poor} active={filters.status === "poor"} disabled={data.summary.statusCounts.poor === 0 && filters.status !== "poor"} tone="text-red-700" href={buildMediaSeoAuditResultsHref(filters, toggleMediaSeoAuditFilter(filters, "status", "poor"))} />
            <StatCard label="需关注" value={data.summary.statusCounts.needs_attention} active={filters.status === "needs_attention"} disabled={data.summary.statusCounts.needs_attention === 0 && filters.status !== "needs_attention"} tone="text-amber-700" href={buildMediaSeoAuditResultsHref(filters, toggleMediaSeoAuditFilter(filters, "status", "needs_attention"))} />
            <StatCard label="良好" value={data.summary.statusCounts.good} active={filters.status === "good"} disabled={data.summary.statusCounts.good === 0 && filters.status !== "good"} tone="text-emerald-700" href={buildMediaSeoAuditResultsHref(filters, toggleMediaSeoAuditFilter(filters, "status", "good"))} />
          </div>
        </section>

        <section aria-labelledby="media-seo-delivery-stats">
          <div className="mb-3">
            <h2 id="media-seo-delivery-stats" className="font-semibold">图片交付与优化统计</h2>
            <p className="mt-1 text-xs text-muted-foreground">统计基于数据库中已保存的图片优化元数据，不扫描磁盘文件。</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7">
            <StatCard label="已优化交付" value={data.summary.responsiveCounts.optimized} active={filters.delivery === "optimized"} disabled={data.summary.responsiveCounts.optimized === 0 && filters.delivery !== "optimized"} href={buildMediaSeoAuditResultsHref(filters, toggleMediaSeoAuditFilter(filters, "delivery", "optimized"))} />
            <StatCard label="缺少优化图" value={data.summary.responsiveCounts.missing} active={filters.delivery === "missing"} disabled={data.summary.responsiveCounts.missing === 0 && filters.delivery !== "missing"} href={buildMediaSeoAuditResultsHref(filters, toggleMediaSeoAuditFilter(filters, "delivery", "missing"))} />
            <StatCard label="优化图不完整" value={data.summary.responsiveCounts.incomplete} active={filters.delivery === "incomplete"} disabled={data.summary.responsiveCounts.incomplete === 0 && filters.delivery !== "incomplete"} href={buildMediaSeoAuditResultsHref(filters, toggleMediaSeoAuditFilter(filters, "delivery", "incomplete"))} />
            <StatCard label="全部 WebP" value={data.summary.responsiveCounts.allWebp} description="所有已生成 Variant 均为 WebP 的图片数量" />
            <StatCard label="优化图过大" value={data.summary.responsiveCounts.largeOptimizedVariant} active={filters.issue === "large-optimized-variant"} disabled={data.summary.responsiveCounts.largeOptimizedVariant === 0 && filters.issue !== "large-optimized-variant"} href={buildMediaSeoAuditResultsHref(filters, toggleMediaSeoAuditFilter(filters, "issue", "large-optimized-variant"))} />
            <StatCard label="原图大但已优化" value={data.summary.responsiveCounts.originalLargeButOptimized} active={filters.issue === "original-large-but-optimized"} disabled={data.summary.responsiveCounts.originalLargeButOptimized === 0 && filters.issue !== "original-large-but-optimized"} href={buildMediaSeoAuditResultsHref(filters, toggleMediaSeoAuditFilter(filters, "issue", "original-large-but-optimized"))} />
            <StatCard label="平均 Variant 数" value={data.summary.responsiveCounts.averageVariantCount} description="当前范围内每张图片的平均优化图数量" />
          </div>
        </section>

        <section aria-labelledby="media-seo-priority-issues">
          <h2 id="media-seo-priority-issues" className="font-semibold">主要问题</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {quickIssues.map((entry) => (
              <StatCard key={entry.issue} label={entry.label} value={data.summary.issueCounts[entry.issue]} active={filters.issue === entry.issue} disabled={data.summary.issueCounts[entry.issue] === 0 && filters.issue !== entry.issue} href={buildMediaSeoAuditResultsHref(filters, toggleMediaSeoAuditFilter(filters, "issue", entry.issue))} />
            ))}
          </div>
        </section>

        <details open={hasAdvancedFilters} className="group rounded-md border bg-card">
          <summary id="media-seo-filters" className="flex cursor-pointer list-none flex-wrap items-center gap-3 rounded-md px-4 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 [&::-webkit-details-marker]:hidden">
            <span aria-hidden="true" className="text-xs transition-transform group-open:rotate-90">▶</span>
            <span className="font-semibold">高级筛选</span>
            {advancedFilterCount > 0 ? <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">已启用 {advancedFilterCount} 项条件</span> : <span className="text-xs text-muted-foreground">按商品、来源、状态、问题或语言组合筛选。</span>}
            <span className="w-full break-words ps-5 text-xs text-muted-foreground sm:w-auto sm:flex-1 sm:text-end">当前：{activeFilterLabels.join(" · ")}</span>
          </summary>
          <div className="border-t p-4" aria-labelledby="media-seo-filters">
            <p className="text-xs text-muted-foreground">切换任一筛选条件会回到第 1 页；切换语言会保留其他条件。</p>
            <form action="/admin/media/seo-audit#media-seo-results" className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              <label className="space-y-1 text-sm xl:col-span-2"><span className="font-medium">搜索图片</span><input name="q" defaultValue={filters.q} maxLength={100} placeholder="名称、文件名、URL、SEO 内容或商品名称" className="h-10 w-full rounded-md border bg-background px-3" /></label>
              <FilterSelect name="productId" label="所属商品" value={filters.productId} options={[{ value: "", label: "全部商品" }, ...data.productOptions.map((option) => ({ value: option.productId, label: option.productTitle }))]} />
              <FilterSelect name="source" label="媒体来源" value={filters.source} options={[{ value: "all", label: "全部来源" }, { value: "library", label: "独立媒体" }, { value: "productImage", label: "产品图片" }, { value: "productMetadata", label: "Product Metadata" }, { value: "mixed", label: "多来源 / 多场景" }]} />
              <FilterSelect name="status" label="质量状态" value={filters.status} options={[{ value: "all", label: "全部状态" }, { value: "poor", label: "较差" }, { value: "needs_attention", label: "需关注" }, { value: "good", label: "良好" }]} />
              <FilterSelect name="issue" label="问题类型" value={filters.issue} options={[{ value: "all", label: "全部问题" }, ...mediaSeoIssueOptions.map((issue) => ({ value: issue, label: mediaSeoIssueLabel(issue) }))]} />
              <FilterSelect name="delivery" label="交付状态" value={filters.delivery} options={[{ value: "all", label: "全部交付状态" }, { value: "optimized", label: "已优化" }, { value: "incomplete", label: "不完整" }, { value: "missing", label: "缺少优化图" }]} />
              <FilterSelect name="locale" label="检查语言" value={filters.locale} options={data.enabledLocales.map((locale) => ({ value: locale, label: `${localeLabels[locale]}${locale === data.defaultLocale ? "（默认）" : ""}` }))} />
              <FilterSelect name="sort" label="排序方式" value={filters.sort} options={[{ value: "worst", label: "问题最严重" }, { value: "best", label: "质量最好" }, { value: "newest", label: "最新创建" }, { value: "oldest", label: "最早创建" }, { value: "largest", label: "文件最大" }, { value: "smallest", label: "文件最小" }]} />
              <FilterSelect name="pageSize" label="每页数量" value={String(filters.pageSize)} options={[10, 20, 50].map((value) => ({ value: String(value), label: `每页 ${value} 条` }))} />
              <div className="flex items-end gap-2"><Button type="submit">筛选</Button><Button asChild variant="outline"><Link href={clearFiltersHref}>清除筛选</Link></Button></div>
            </form>
          </div>
        </details>

        <section id="media-seo-results" aria-labelledby="media-seo-results-title" className="scroll-mt-28 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h2 id="media-seo-results-title" className="font-semibold">当前匹配 {data.totalMatching} 张图片</h2><p className="mt-1 break-words text-xs text-muted-foreground">当前筛选：{activeFilterLabels.join(" · ")}</p></div>
            <p className="text-xs text-muted-foreground">第 {data.page} / {data.totalPages} 页</p>
          </div>

        {data.totalImages === 0 ? (
          <EmptyState title="没有可检查的图片" description="上传或添加图片后，可以在这里检查图片 SEO 和响应式交付状态。" action={<Button asChild><Link href="/admin/media/upload">上传媒体</Link></Button>} />
        ) : data.items.length === 0 ? (
          <EmptyState title="没有符合当前条件的图片。" description="可以调整筛选条件或清除筛选。" action={<Button asChild variant="outline"><Link href={clearFiltersHref}>清除筛选</Link></Button>} />
        ) : (
          <div className="space-y-4">
            {data.items.map((item) => {
              const context = [...item.usageContexts].sort((left, right) => left.quality.overallScore - right.quality.overallScore)[0];
              const itemReturnTo = buildMediaSeoAuditHref(filters, { open: item.canonicalKey });
              return (
                <MediaSeoAuditResultCard
                  key={item.canonicalKey}
                  itemKey={item.canonicalKey}
                  defaultOpen={filters.open === item.canonicalKey}
                  actions={<Button asChild size="sm" variant="outline"><Link href={detailHref(item.id, itemReturnTo)}>详情</Link></Button>}
                  summary={(
                    <div className="grid gap-4 lg:grid-cols-[112px_minmax(0,1fr)_220px]">
                      <div className="aspect-square overflow-hidden rounded-md border bg-muted/30"><img src={item.url} alt={context?.alt || item.displayName || "媒体图片"} className="h-full w-full object-contain" loading="lazy" /></div>
                      <div className="min-w-0 space-y-3">
                        <div className="flex flex-wrap items-center gap-2"><h2 className="break-words font-semibold">{item.displayName}</h2><span className={`rounded-full border px-2 py-0.5 text-xs ${scoreClass(item.overallStatus)}`}>综合：{mediaSeoStatusLabel(item.overallStatus)} · {item.overallScore}</span><span className="rounded-full border px-2 py-0.5 text-xs">{item.usageContexts.length} 个使用场景</span></div>
                        <p className="line-clamp-1 break-all text-xs text-muted-foreground">{item.url}</p>
                        <div className="grid gap-2 text-xs sm:grid-cols-3"><p>可访问性：<strong>{item.accessibilityScore}</strong></p><p>内容完整度：<strong>{item.contentScore}</strong></p><p>技术交付：<strong>{item.technicalScore}</strong></p></div>
                        <div className="grid gap-2 text-xs sm:grid-cols-4"><FieldState label="ALT" filled={Boolean(context?.alt)} /><FieldState label="标题" filled={Boolean(context?.title)} /><FieldState label="说明" filled={Boolean(context?.caption)} /><FieldState label="描述" filled={Boolean(context?.description)} /></div>
                        <div className="flex flex-wrap gap-2">{item.issues.length ? item.issues.slice(0, 6).map((issue, index) => <span key={`${issue.type}-${index}`} title={issue.detail} className={`rounded-full border px-2 py-1 text-xs ${issueClass(issue.severity)}`}>{issue.label}</span>) : <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs text-emerald-700">暂无明显问题</span>}</div>
                      </div>
                      <aside className="space-y-2 rounded-md border bg-muted/20 p-3 text-xs"><p><span className="font-medium">真实文件名：</span><span className="break-all">{item.actualFileName}</span></p><p><span className="font-medium">建议文件名：</span><span className="break-all">{item.fileAudit.suggestedFileName}</span><span className="ms-1 text-muted-foreground">（{item.recommendedFileName ? "已准备" : "自动建议"}）</span></p><p>{formatFileSize(item.size)} · {item.contentType || "未知格式"}</p><p>检查语言：{localeLabels[filters.locale]}</p></aside>
                    </div>
                  )}
                  details={(
                    <div className="space-y-5">
                      <MediaSeoUsageContexts contexts={item.usageContexts} enabledLocales={data.enabledLocales} defaultLocale={data.defaultLocale} suggestedFileName={item.fileAudit.suggestedFileName} returnContext={itemReturnTo} />
                      <details className="rounded-md border bg-background"><summary className="cursor-pointer px-3 py-2 text-sm font-medium">文件技术审计</summary><div className="grid gap-2 border-t p-3 text-xs sm:grid-cols-2"><p>真实文件名：{item.actualFileName}</p><p>技术评分：{item.fileAudit.score}</p><p>响应式状态：{item.fileAudit.responsive.status === "optimized" ? "已优化" : item.fileAudit.responsive.status === "incomplete" ? "不完整" : "缺少优化图"}</p><p>WebP：{item.fileAudit.responsive.webpVariantCount} / {item.fileAudit.responsive.variantCount}</p><p className="sm:col-span-2">尺寸：{item.fileAudit.responsive.variants.map((variant) => `${variant.width ?? "?"}w`).join(" · ") || "无"}</p></div></details>
                    </div>
                  )}
                />
              );
            })}
          </div>
        )}

        {data.totalPages > 1 ? (
          <nav className="flex flex-wrap items-center justify-center gap-2" aria-label="图片 SEO 检查分页">
            {data.page > 1 ? <Button asChild size="sm" variant="outline"><Link href={buildMediaSeoAuditResultsHref(filters, { page: data.page - 1 })}>上一页</Link></Button> : <Button type="button" size="sm" variant="outline" disabled>上一页</Button>}
            {pageWindow(data.page, data.totalPages).map((page) => <Button key={page} asChild size="sm" variant={page === data.page ? "default" : "outline"}><Link href={buildMediaSeoAuditResultsHref(filters, { page })}>{page}</Link></Button>)}
            {data.page < data.totalPages ? <Button asChild size="sm" variant="outline"><Link href={buildMediaSeoAuditResultsHref(filters, { page: data.page + 1 })}>下一页</Link></Button> : <Button type="button" size="sm" variant="outline" disabled>下一页</Button>}
          </nav>
        ) : null}
        </section>
      </div>
    </AdminShell>
  );
}

function FilterSelect({ name, label, value, options }: { name: string; label: string; value: string; options: Array<{ value: string; label: string }> }) {
  return <label className="space-y-1 text-sm"><span className="font-medium">{label}</span><select name={name} defaultValue={value} className="h-10 w-full rounded-md border bg-background px-3">{options.map((option) => <option key={option.value || "all"} value={option.value}>{option.label}</option>)}</select></label>;
}

function FieldState({ label, filled }: { label: string; filled: boolean }) {
  return <span className={filled ? "text-emerald-700" : "text-amber-700"}>{label}：{filled ? "已填写" : "缺失"}</span>;
}

function EmptyState({ title, description, action }: { title: string; description: string; action: React.ReactNode }) {
  return <div className="rounded-md border border-dashed bg-card p-8 text-center"><h2 className="font-semibold">{title}</h2><p className="mt-2 text-sm text-muted-foreground">{description}</p><div className="mt-4">{action}</div></div>;
}
