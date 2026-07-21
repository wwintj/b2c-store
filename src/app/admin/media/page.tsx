/* eslint-disable @next/next/no-img-element */
import { FileText, Video } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { AdminToast } from "@/components/admin/admin-toast";
import { CopyMediaSnippetButton } from "@/components/admin/copy-media-snippet-button";
import { Button } from "@/components/ui/button";
import { getMediaLibraryData, type MediaItem, type MediaSort } from "@/lib/admin/media-library";
import {
  buildMediaLibraryHref,
  mediaKindLabel,
  parseMediaLibraryFilters,
  type MediaLibraryFilters,
  type MediaOptimizationFilter,
  type MediaSourceFilter
} from "@/lib/admin/media-library-ui";

const detailKinds = { image: "images", video: "videos", attachment: "attachments" } as const;

const sortOptions: Array<{ value: MediaSort; label: string }> = [
  { value: "latest", label: "最新上传" },
  { value: "oldest", label: "最早上传" },
  { value: "size_desc", label: "文件从大到小" },
  { value: "size_asc", label: "文件从小到大" }
];

const sourceOptions: Array<{ value: MediaSourceFilter; label: string }> = [
  { value: "all", label: "全部来源" },
  { value: "independent", label: "独立媒体" },
  { value: "product", label: "商品媒体" },
  { value: "mixed", label: "独立媒体并被商品使用" }
];

const optimizationOptions: Array<{ value: MediaOptimizationFilter; label: string }> = [
  { value: "all", label: "全部优化状态" },
  { value: "optimized", label: "已生成优化图" },
  { value: "unoptimized", label: "未生成优化图" }
];

function formatDateTime(value: Date) {
  const parts = new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    hourCycle: "h23"
  }).formatToParts(value);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}`;
}

function formatFileSize(size: number | null) {
  if (typeof size !== "number" || !Number.isFinite(size) || size < 0) return "大小未知";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  if (size < 1024 * 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  return `${(size / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

function mediaPreview(item: MediaItem) {
  if (item.kind === "image") {
    return <img src={item.url} alt={item.alt || item.displayName || "媒体图片"} className="h-full w-full object-contain" loading="lazy" />;
  }
  const Icon = item.kind === "video" ? Video : FileText;
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-muted/50 text-muted-foreground">
      <Icon className="h-8 w-8" aria-hidden="true" />
      <span className="text-xs font-medium">{mediaKindLabel(item.kind)}</span>
    </div>
  );
}

function kindBadgeClass(kind: MediaItem["kind"]) {
  if (kind === "image") return "border-blue-200 bg-blue-50 text-blue-700";
  if (kind === "video") return "border-violet-200 bg-violet-50 text-violet-700";
  return "border-amber-200 bg-amber-50 text-amber-800";
}

function hasActiveFilters(filters: MediaLibraryFilters) {
  return Boolean(
    filters.kind !== "all" || filters.q || filters.productId || filters.source !== "all" ||
    filters.optimization !== "all" || filters.sort !== "latest" || filters.page > 1
  );
}

async function applyMediaFilters(formData: FormData) {
  "use server";
  const value = (name: string) => String(formData.get(name) ?? "");
  const filters = parseMediaLibraryFilters({
    kind: value("kind"),
    q: value("q"),
    productId: value("productId"),
    source: value("source"),
    optimization: value("optimization"),
    sort: value("sort"),
    page: 1
  });
  redirect(buildMediaLibraryHref(filters));
}

export default async function AdminMediaPage({
  searchParams
}: {
  searchParams: Promise<{
    kind?: string;
    error?: string;
    deleted?: string;
    q?: string;
    sort?: string;
    productId?: string;
    source?: string;
    optimization?: string;
    page?: string;
  }>;
}) {
  const query = await searchParams;
  const result = await getMediaLibraryData({
    kind: query.kind,
    query: query.q,
    productId: query.productId,
    source: query.source,
    optimization: query.optimization,
    sort: query.sort,
    page: query.page
  });
  const { selectedFilters, pageItems, productOptions, counts, totalCount, filteredCount, totalPages, page } = result;
  const currentListHref = buildMediaLibraryHref(selectedFilters, { page });
  const preservedQuery = currentListHref.slice("/admin/media".length);
  const kinds = [
    { value: "all" as const, label: "全部", count: counts.all },
    { value: "image" as const, label: "图片", count: counts.image },
    { value: "video" as const, label: "视频", count: counts.video },
    { value: "attachment" as const, label: "附件", count: counts.attachment }
  ];

  return (
    <AdminShell
      title="媒体文件"
      description="管理、查找和复用网站中的图片、视频和附件。"
      actions={<Button asChild><Link href="/admin/media/upload">上传媒体</Link></Button>}
      callbackUrl={currentListHref}
    >
      {query.deleted === "1" ? <AdminToast message="媒体删除成功。" clearQueryParams={["deleted", "error"]} /> : null}
      {query.error ? <AdminToast type="error" message="媒体不存在或操作失败，请稍后重试。" clearQueryParams={["deleted", "error"]} /> : null}

      <div className="space-y-5">
        <p className="text-sm text-muted-foreground">
          共 {totalCount} 个媒体文件{filteredCount !== totalCount ? `，当前筛选 ${filteredCount} 个` : ""}
        </p>

        <nav className="flex flex-wrap gap-2" aria-label="媒体类型筛选">
          {kinds.map((item) => (
            <Button key={item.value} asChild variant={selectedFilters.kind === item.value ? "default" : "outline"} size="sm">
              <Link href={buildMediaLibraryHref(selectedFilters, { kind: item.value, page: 1 })}>
                {item.label} {item.count}
              </Link>
            </Button>
          ))}
        </nav>

        <form action={applyMediaFilters} data-media-filter-form="true" className="grid gap-3 rounded-md border bg-card p-4 md:grid-cols-2 2xl:grid-cols-[minmax(280px,1.6fr)_220px_200px_200px_190px_auto]">
          <input type="hidden" name="kind" value={selectedFilters.kind} />
          <label className="space-y-2 text-sm">
            <span className="font-medium">搜索媒体</span>
            <input
              name="q"
              defaultValue={selectedFilters.q}
              maxLength={100}
              placeholder="搜索文件名、标题、ALT、描述或商品名称"
              className="h-10 w-full rounded-md border bg-background px-3"
            />
          </label>
          <label className="min-w-0 space-y-2 text-sm">
            <span className="font-medium">所属商品</span>
            <select name="productId" defaultValue={selectedFilters.productId} className="h-10 w-full rounded-md border bg-background px-3">
              <option value="">全部商品</option>
              {productOptions.map((option) => <option key={option.productId} value={option.productId}>{option.productTitle} ({option.count})</option>)}
            </select>
          </label>
          <label className="space-y-2 text-sm">
            <span className="font-medium">媒体来源</span>
            <select name="source" defaultValue={selectedFilters.source} className="h-10 w-full rounded-md border bg-background px-3">
              {sourceOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
          <label className="space-y-2 text-sm">
            <span className="font-medium">图片优化状态</span>
            <select name="optimization" defaultValue={selectedFilters.optimization} className="h-10 w-full rounded-md border bg-background px-3">
              {optimizationOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
          <label className="space-y-2 text-sm">
            <span className="font-medium">排序方式</span>
            <select name="sort" defaultValue={selectedFilters.sort} className="h-10 w-full rounded-md border bg-background px-3">
              {sortOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
          <div className="flex items-end gap-2">
            <Button type="submit">筛选</Button>
            {hasActiveFilters(selectedFilters) ? <Button asChild type="button" variant="outline"><Link href="/admin/media">清除</Link></Button> : null}
          </div>
        </form>

        {totalCount === 0 ? (
          <div className="rounded-md border bg-card p-8 text-center">
            <h2 className="font-semibold">媒体库为空</h2>
            <p className="mt-2 text-sm text-muted-foreground">上传图片、视频或附件后，可以在产品、博客和页面中复用。</p>
            <Button asChild className="mt-4"><Link href="/admin/media/upload">上传媒体</Link></Button>
          </div>
        ) : filteredCount === 0 ? (
          <div className="rounded-md border bg-card p-8 text-center">
            <h2 className="font-semibold">没有符合当前条件的媒体文件。</h2>
            <p className="mt-2 text-sm text-muted-foreground">可以调整搜索词或清除筛选条件。</p>
            <Button asChild variant="outline" className="mt-4"><Link href="/admin/media">清除筛选</Link></Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-7">
            {pageItems.map((item) => (
              <article key={`${item.kind}-${item.id}`} className="min-w-0 overflow-hidden rounded-md border bg-card">
                <div className="aspect-square overflow-hidden bg-muted/40 p-1">{mediaPreview(item)}</div>
                <div className="space-y-2 p-2 text-xs">
                  <h2 className="line-clamp-2 break-words font-medium" title={item.displayName}>{item.displayName}</h2>
                  <div className="flex flex-wrap gap-1">
                    <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] ${kindBadgeClass(item.kind)}`}>{mediaKindLabel(item.kind)}</span>
                    {item.kind === "image" ? (
                      <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] ${item.imageOptimization ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
                        {item.imageOptimization ? "已优化" : "未优化"}
                      </span>
                    ) : null}
                  </div>
                  <p className="line-clamp-2 break-words text-muted-foreground" title={item.productTitle}>关联：{item.productTitle}</p>
                  <p className="break-words text-muted-foreground">{formatFileSize(item.size)} · {formatDateTime(item.createdAt)}</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    <Button asChild variant="outline" size="sm" className="h-7 min-w-0 px-1 text-xs">
                      <Link href={`/admin/media/${detailKinds[item.kind]}/${item.id}${preservedQuery}`}>查看</Link>
                    </Button>
                    <CopyMediaSnippetButton text={item.publicUrl} label="复制 URL" size="sm" className="h-7 min-w-0 px-1 text-xs" />
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {filteredCount > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm">
            <span className="text-muted-foreground">共 {filteredCount} 个媒体文件</span>
            <div className="flex flex-wrap items-center gap-3">
              {page > 1 ? <Button asChild variant="outline" size="sm"><Link href={buildMediaLibraryHref(selectedFilters, { page: page - 1 })}>上一页</Link></Button> : <Button variant="outline" size="sm" disabled>上一页</Button>}
              <span>第 {page} / {totalPages} 页</span>
              {page < totalPages ? <Button asChild variant="outline" size="sm"><Link href={buildMediaLibraryHref(selectedFilters, { page: page + 1 })}>下一页</Link></Button> : <Button variant="outline" size="sm" disabled>下一页</Button>}
            </div>
          </div>
        ) : null}
      </div>
    </AdminShell>
  );
}
