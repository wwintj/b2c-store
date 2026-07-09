/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import type { ReactNode } from "react";
import { AdminShell } from "@/components/admin-shell";
import { MediaSeoAuditRefreshButton } from "@/components/admin/media-seo-audit-refresh-button";
import { MediaSeoQuickEditCard } from "@/components/admin/media-seo-quick-edit-card";
import { Button } from "@/components/ui/button";
import { getMediaSeoAuditData, type MediaSeoAuditFilter } from "@/lib/admin/media-seo-audit";
import type { MediaSeoIssueSeverity, MediaSeoIssueType, MediaSeoStatus } from "@/lib/media-seo-quality";

const issueFilters: Array<{ value: MediaSeoAuditFilter; label: string; description: string }> = [
  { value: "all", label: "全部", description: "所有图片" },
  { value: "poor", label: "Poor", description: "分数低于 50" },
  { value: "good", label: "Good", description: "分数 80+" },
  { value: "missing-alt", label: "缺少 ALT", description: "可访问性与图片 SEO 重点" },
  { value: "missing-title", label: "缺少标题", description: "后台语义信息不完整" },
  { value: "missing-caption", label: "缺少 Caption", description: "图片说明不完整" },
  { value: "missing-description", label: "缺少描述", description: "图片上下文不完整" },
  { value: "bad-file-name", label: "文件名不友好", description: "建议使用语义化文件名" },
  { value: "large-file", label: "文件过大", description: "可能影响页面加载" },
  { value: "missing-optimized-variants", label: "缺少优化图", description: "没有检测到响应式 WebP 优化图" },
  { value: "incomplete-responsive-variants", label: "优化图不完整", description: "响应式尺寸覆盖不足" },
  { value: "large-optimized-variant", label: "优化图过大", description: "优化后的 WebP 文件仍然偏大" }
];

const issueLabels: Record<MediaSeoIssueType, string> = {
  "missing-alt": "ALT",
  "missing-title": "标题",
  "missing-caption": "Caption",
  "missing-description": "描述",
  "bad-file-name": "文件名",
  "large-file": "大小",
  format: "格式",
  "missing-optimized-variants": "缺少优化图",
  "incomplete-responsive-variants": "优化图不完整",
  "missing-webp-variants": "缺少 WebP",
  "large-optimized-variant": "优化图过大",
  "original-large-but-optimized": "原图大但已优化"
};

const statusLabels: Record<MediaSeoStatus, string> = {
  good: "Good",
  needs_attention: "Needs Attention",
  poor: "Poor"
};

function formatFileSize(size: number | null) {
  if (typeof size !== "number" || !Number.isFinite(size) || size < 0) {
    return "未知";
  }

  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function buildAuditHref(issue: MediaSeoAuditFilter, page = 1) {
  const params = new URLSearchParams();
  if (issue !== "all") params.set("issue", issue);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return `/admin/media/seo-audit${query ? `?${query}` : ""}`;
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

function responsiveStatusClass(status: string) {
  if (status === "optimized") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (status === "missing") return "border-red-200 bg-red-50 text-red-700";
  if (status === "incomplete") return "border-amber-200 bg-amber-50 text-amber-700";
  return "border-slate-200 bg-slate-50 text-slate-600";
}

function pageWindow(page: number, totalPages: number) {
  const start = Math.max(1, page - 2);
  const end = Math.min(totalPages, page + 2);
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

function summaryCardClass(active: boolean, disabled = false) {
  return [
    "block rounded-md border bg-card p-4 text-left transition",
    active ? "border-primary bg-primary/5 ring-1 ring-primary/30" : "",
    disabled ? "cursor-not-allowed opacity-60" : "hover:border-primary hover:bg-muted/30"
  ].filter(Boolean).join(" ");
}

function SummaryFilterCard({
  issue,
  selectedIssue,
  count,
  label,
  value,
  valueClassName,
  children
}: {
  issue: MediaSeoAuditFilter;
  selectedIssue: MediaSeoAuditFilter;
  count: number;
  label: string;
  value: ReactNode;
  valueClassName?: string;
  children?: ReactNode;
}) {
  const active = selectedIssue === issue;
  const disabled = count <= 0 && issue !== "all";
  const content = (
    <>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`mt-2 text-2xl font-semibold ${valueClassName ?? ""}`}>{value}</p>
      {children}
    </>
  );

  return disabled ? (
    <div className={summaryCardClass(active, true)} aria-disabled="true">
      {content}
    </div>
  ) : (
    <Link href={buildAuditHref(issue)} className={summaryCardClass(active)}>
      {content}
    </Link>
  );
}

export default async function AdminMediaSeoAuditPage({
  searchParams
}: {
  searchParams: Promise<{ issue?: string; page?: string }>;
}) {
  const { issue, page } = await searchParams;
  const data = await getMediaSeoAuditData({ issue, page });

  return (
    <AdminShell
      title="媒体库 SEO 检查"
      description="只读检查图片 ALT、标题、说明、文件名、格式与体积，不会修改媒体文件。"
      callbackUrl="/admin/media/seo-audit"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-card p-4">
          <div>
            <h2 className="font-semibold">图片 SEO Audit</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              当前只检查图片媒体，PDF、视频和附件会自动跳过；文件大小仅使用已保存元数据，不读取原始文件。
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <MediaSeoAuditRefreshButton />
            <Button asChild variant="outline">
              <Link href="/admin/media">返回媒体库</Link>
            </Button>
            <Button asChild>
              <Link href="/admin/media/upload">上传媒体</Link>
            </Button>
          </div>
        </div>

        <section className="grid gap-3 md:grid-cols-4">
          <SummaryFilterCard issue="all" selectedIssue={data.selectedIssue} count={data.summary.totalImages} label="图片总数" value={data.summary.totalImages} />
          <div className="rounded-md border bg-card p-4">
            <p className="text-xs text-muted-foreground">平均分</p>
            <p className="mt-2 text-2xl font-semibold">{data.summary.averageScore}</p>
          </div>
          <SummaryFilterCard issue="poor" selectedIssue={data.selectedIssue} count={data.summary.statusCounts.poor} label="Poor" value={data.summary.statusCounts.poor} valueClassName="text-red-700" />
          <SummaryFilterCard issue="good" selectedIssue={data.selectedIssue} count={data.summary.statusCounts.good} label="Good" value={data.summary.statusCounts.good} valueClassName="text-emerald-700" />
        </section>

        <section className="grid gap-3 md:grid-cols-4 xl:grid-cols-7">
          <div className="rounded-md border bg-card p-4">
            <p className="text-xs text-muted-foreground">已优化交付</p>
            <p className="mt-2 text-2xl font-semibold text-emerald-700">{data.summary.responsiveCounts.optimized}</p>
          </div>
          <SummaryFilterCard issue="missing-optimized-variants" selectedIssue={data.selectedIssue} count={data.summary.responsiveCounts.missing} label="缺少优化图" value={data.summary.responsiveCounts.missing} valueClassName="text-red-700" />
          <SummaryFilterCard issue="incomplete-responsive-variants" selectedIssue={data.selectedIssue} count={data.summary.responsiveCounts.incomplete} label="优化图不完整" value={data.summary.responsiveCounts.incomplete} valueClassName="text-amber-700" />
          <div className="rounded-md border bg-card p-4">
            <p className="text-xs text-muted-foreground">全部 WebP</p>
            <p className="mt-2 text-2xl font-semibold">{data.summary.responsiveCounts.allWebp}</p>
          </div>
          <SummaryFilterCard issue="large-optimized-variant" selectedIssue={data.selectedIssue} count={data.summary.responsiveCounts.largeOptimizedVariant} label="优化图过大" value={data.summary.responsiveCounts.largeOptimizedVariant} valueClassName="text-amber-700" />
          <div className="rounded-md border bg-card p-4">
            <p className="text-xs text-muted-foreground">平均 Variant 数</p>
            <p className="mt-2 text-2xl font-semibold">{data.summary.responsiveCounts.averageVariantCount}</p>
          </div>
          <div className="rounded-md border bg-card p-4">
            <p className="text-xs text-muted-foreground">原图大但已优化</p>
            <p className="mt-2 text-2xl font-semibold">{data.summary.responsiveCounts.originalLargeButOptimized}</p>
          </div>
        </section>

        <section className="grid gap-3 md:grid-cols-4 xl:grid-cols-6">
          <SummaryFilterCard issue="missing-alt" selectedIssue={data.selectedIssue} count={data.summary.issueCounts["missing-alt"]} label="缺少 ALT" value={data.summary.issueCounts["missing-alt"]} valueClassName="text-red-700" />
          <SummaryFilterCard issue="missing-title" selectedIssue={data.selectedIssue} count={data.summary.issueCounts["missing-title"]} label="缺少标题" value={data.summary.issueCounts["missing-title"]} valueClassName="text-amber-700" />
          <SummaryFilterCard issue="missing-caption" selectedIssue={data.selectedIssue} count={data.summary.issueCounts["missing-caption"]} label="缺少 Caption" value={data.summary.issueCounts["missing-caption"]} valueClassName="text-amber-700" />
          <SummaryFilterCard issue="missing-description" selectedIssue={data.selectedIssue} count={data.summary.issueCounts["missing-description"]} label="缺少描述" value={data.summary.issueCounts["missing-description"]} valueClassName="text-amber-700" />
          <SummaryFilterCard issue="bad-file-name" selectedIssue={data.selectedIssue} count={data.summary.issueCounts["bad-file-name"]} label="文件名不友好" value={data.summary.issueCounts["bad-file-name"]} valueClassName="text-amber-700" />
          <SummaryFilterCard issue="large-file" selectedIssue={data.selectedIssue} count={data.summary.issueCounts["large-file"]} label="原图过大" value={data.summary.issueCounts["large-file"]} valueClassName="text-amber-700" />
        </section>

        <section className="rounded-md border bg-card p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold">问题筛选</h2>
              <p className="mt-1 text-sm text-muted-foreground">筛选只影响列表；顶部统计基于全部图片元数据。</p>
              <p className="mt-1 text-sm text-primary">
                当前筛选：{issueFilters.find((filter) => filter.value === data.selectedIssue)?.label ?? "全部"}
              </p>
            </div>
            <p className="text-sm text-muted-foreground">
              匹配 {data.totalMatching} 张，当前第 {data.page} / {data.totalPages} 页
            </p>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {issueFilters.map((filter) => (
              <Button
                key={filter.value}
                asChild
                size="sm"
                variant={data.selectedIssue === filter.value ? "default" : "outline"}
                title={filter.description}
              >
                <Link href={buildAuditHref(filter.value)}>
                  {filter.label}
                  {filter.value !== "all" && filter.value !== "poor" && filter.value !== "good"
                    ? ` (${data.summary.issueCounts[filter.value]})`
                    : null}
                  {filter.value === "poor" ? ` (${data.summary.statusCounts.poor})` : null}
                  {filter.value === "good" ? ` (${data.summary.statusCounts.good})` : null}
                </Link>
              </Button>
            ))}
          </div>
        </section>

        {data.items.length === 0 ? (
          <div className="rounded-md border border-dashed bg-card p-8 text-center text-sm text-muted-foreground">
            当前筛选下没有需要显示的图片。
          </div>
        ) : (
          <div className="space-y-4">
            {data.items.map((item) => (
              <article key={`${item.kind}-${item.id}`} className="overflow-hidden rounded-md border bg-card">
                <div className="grid gap-4 p-4 lg:grid-cols-[160px_minmax(0,1fr)_220px]">
                  <div className="aspect-square overflow-hidden rounded-md border bg-muted/30">
                    <img
                      src={item.url}
                      alt={item.alt || item.displayName || "媒体图片"}
                      className="h-full w-full object-contain"
                      loading="lazy"
                    />
                  </div>

                  <div className="min-w-0 space-y-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="break-words text-base font-semibold">{item.displayName}</h2>
                        <span className={`rounded-full border px-2 py-0.5 text-xs font-medium ${scoreClass(item.audit.status)}`}>
                          {statusLabels[item.audit.status]} · {item.audit.score}
                        </span>
                      </div>
                      <p className="mt-1 break-all text-xs text-muted-foreground">{item.url}</p>
                    </div>

                    <dl className="grid gap-2 text-sm sm:grid-cols-2">
                      <div>
                        <dt className="text-xs text-muted-foreground">ALT</dt>
                        <dd className="mt-1 line-clamp-2">{item.alt || "未填写"}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">标题</dt>
                        <dd className="mt-1 line-clamp-2">{item.title || "未填写"}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">Caption</dt>
                        <dd className="mt-1 line-clamp-2">{item.caption || "未填写"}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">描述</dt>
                        <dd className="mt-1 line-clamp-2">{item.description || "未填写"}</dd>
                      </div>
                    </dl>

                    <div className="flex flex-wrap gap-2">
                      {item.audit.issues.length ? item.audit.issues.map((issueItem, index) => (
                        <span
                          key={`${issueItem.type}-${index}`}
                          title={issueItem.detail}
                          className={`rounded-full border px-2 py-1 text-xs ${issueClass(issueItem.severity)}`}
                        >
                          {issueItem.label}
                        </span>
                      )) : (
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs text-emerald-700">
                          暂无明显问题
                        </span>
                      )}
                    </div>

                    <section className="rounded-md border bg-muted/20 p-3 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold">响应式交付</h3>
                        <span className={`rounded-full border px-2 py-0.5 text-xs ${responsiveStatusClass(item.audit.responsive.status)}`}>
                          {item.audit.responsive.status === "optimized"
                            ? "已优化"
                            : item.audit.responsive.status === "incomplete"
                              ? "不完整"
                              : item.audit.responsive.status === "missing"
                                ? "缺少优化图"
                                : "未知"}
                        </span>
                      </div>
                      {item.audit.responsive.variantCount > 0 ? (
                        <div className="mt-2 space-y-2 text-xs text-muted-foreground">
                          <p>
                            {item.audit.responsive.webpVariantCount === item.audit.responsive.variantCount
                              ? `检测到 ${item.audit.responsive.variantCount} 个 WebP 优化图`
                              : `检测到 ${item.audit.responsive.variantCount} 个优化图，其中 ${item.audit.responsive.webpVariantCount} 个为 WebP`}
                          </p>
                          <p className="break-words">
                            尺寸：{item.audit.responsive.variants.map((variant) => `${variant.width ?? "?"}w`).join(" · ")}
                          </p>
                          {item.audit.responsive.missingWidths.length ? (
                            <p className="text-amber-700">
                              缺少：{item.audit.responsive.missingWidths.map((width) => `${width}w`).join(" · ")}
                            </p>
                          ) : (
                            <p className="text-emerald-700">尺寸覆盖完整。</p>
                          )}
                          <p>
                            最大优化图：{typeof item.audit.responsive.largestVariantBytes === "number" ? formatFileSize(item.audit.responsive.largestVariantBytes) : "未知"}
                          </p>
                          <p>
                            Original：{item.contentType || "未知"}，{formatFileSize(item.size)}
                            <span className="mx-2">/</span>
                            Delivery：{item.audit.responsive.webpVariantCount ? "WebP optimized" : "未检测到 WebP"}
                          </p>
                        </div>
                      ) : (
                        <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                          <p>未检测到 WebP 响应式优化图。</p>
                          <p>如果该图片用于前台展示，请重新生成响应式优化图或重新上传。</p>
                        </div>
                      )}
                    </section>

                    <MediaSeoQuickEditCard
                      id={item.id}
                      productId={item.productId}
                      source={item.source}
                      initialValues={{
                        alt: item.alt,
                        title: item.title,
                        caption: item.caption,
                        description: item.description
                      }}
                      currentFileName={item.fileName}
                      suggestedFileName={item.recommendedFileName || item.audit.suggestedFileName}
                      detailHref={`/admin/media/images/${item.id}`}
                      showFileNameSeo={item.audit.issues.some((issueItem) => issueItem.type === "bad-file-name")}
                    />
                  </div>

                  <aside className="space-y-3 rounded-md border bg-muted/20 p-3 text-sm">
                    <div>
                      <p className="text-xs text-muted-foreground">文件名</p>
                      <p className="mt-1 break-all font-medium">{item.fileName}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">建议文件名</p>
                      <p className="mt-1 break-all">{item.recommendedFileName || item.audit.suggestedFileName}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                      <p>大小：{formatFileSize(item.size)}</p>
                      <p>格式：{item.contentType || "未知"}</p>
                    </div>
                    <p className="line-clamp-2 text-xs text-muted-foreground">关联：{item.productTitle}</p>
                    <Button asChild size="sm" className="w-full">
                      <Link href={`/admin/media/images/${item.id}`}>
                        查看 / 编辑媒体
                      </Link>
                    </Button>
                  </aside>
                </div>
              </article>
            ))}
          </div>
        )}

        {data.totalPages > 1 ? (
          <nav className="flex flex-wrap items-center justify-center gap-2" aria-label="媒体 SEO 检查分页">
            <Button asChild size="sm" variant="outline" aria-disabled={data.page <= 1}>
              <Link href={buildAuditHref(data.selectedIssue, Math.max(1, data.page - 1))}>上一页</Link>
            </Button>
            {pageWindow(data.page, data.totalPages).map((pageNumber) => (
              <Button
                key={pageNumber}
                asChild
                size="sm"
                variant={pageNumber === data.page ? "default" : "outline"}
              >
                <Link href={buildAuditHref(data.selectedIssue, pageNumber)}>
                  {pageNumber}
                </Link>
              </Button>
            ))}
            <Button asChild size="sm" variant="outline" aria-disabled={data.page >= data.totalPages}>
              <Link href={buildAuditHref(data.selectedIssue, Math.min(data.totalPages, data.page + 1))}>下一页</Link>
            </Button>
          </nav>
        ) : null}

        <section className="rounded-md border bg-muted/20 p-4 text-sm text-muted-foreground">
          <h2 className="font-semibold text-foreground">说明</h2>
          <p className="mt-2">
            本页只做只读 SEO 质检，不会自动改 ALT、标题、Caption、描述、推荐文件名，也不会读取图片二进制内容或调用 AI/OCR。
          </p>
          <p className="mt-2">
            分数用于辅助排序：Good 为 80-100，Needs Attention 为 50-79，Poor 为 0-49。请进入媒体详情页手动调整字段后再复查。
          </p>
          <p className="mt-2">
            当前可追踪问题类型：{Object.values(issueLabels).join("、")}。
          </p>
        </section>
      </div>
    </AdminShell>
  );
}
