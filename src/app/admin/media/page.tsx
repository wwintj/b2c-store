/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { CopyMediaSnippetButton } from "@/components/admin/copy-media-snippet-button";
import { Button } from "@/components/ui/button";
import { AdminToast } from "@/components/admin/admin-toast";
import { getMediaLibraryData, type MediaSort } from "@/lib/admin/media-library";

const filters = [
  { href: "/admin/media", label: "全部", value: "all" },
  { href: "/admin/media?kind=image", label: "圖片", value: "image" },
  { href: "/admin/media?kind=video", label: "影片", value: "video" },
  { href: "/admin/media?kind=attachment", label: "附件", value: "attachment" }
];

const kindLabels: Record<string, string> = {
  image: "圖片",
  video: "影片",
  attachment: "附件"
};

const detailKinds: Record<string, string> = {
  image: "images",
  video: "videos",
  attachment: "attachments"
};

const sortOptions: Array<{ value: MediaSort; label: string }> = [
  { value: "latest", label: "最新上傳" },
  { value: "oldest", label: "最早上傳" },
  { value: "size_desc", label: "文件大小從大到小" },
  { value: "size_asc", label: "文件大小從小到大" }
];

function buildMediaQueryString({
  kind,
  q,
  sort,
  productId
}: {
  kind?: string;
  q?: string;
  sort?: string;
  productId?: string;
}) {
  const params = new URLSearchParams();

  if (kind && kind !== "all") {
    params.set("kind", kind);
  }
  if (q?.trim()) {
    params.set("q", q.trim());
  }
  if (sort && sort !== "latest") {
    params.set("sort", sort);
  }
  if (productId?.trim()) {
    params.set("productId", productId.trim());
  }

  const queryString = params.toString();
  return queryString ? `?${queryString}` : "";
}

function formatDateTime(value: Date) {
  const parts = new Intl.DateTimeFormat("zh-TW", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).formatToParts(value);

  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}:${get("second")}`;
}

function formatFileSize(size: number | null) {
  if (typeof size !== "number" || !Number.isFinite(size) || size < 0) {
    return "未知";
  }

  if (size < 1024) {
    return `${size} B`;
  }

  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }

  if (size < 1024 * 1024 * 1024) {
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  }

  return `${(size / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

function mediaPreview(kind: string, url: string, alt: string) {
  if (kind === "image") {
    return (
      <img
        src={url}
        alt={alt || "媒體圖片"}
        className="h-full w-full object-contain"
        loading="lazy"
      />
    );
  }

  return (
    <div className="flex h-full w-full items-center justify-center bg-muted text-xs text-muted-foreground">
      {kind === "video" ? "影片" : "附件"}
    </div>
  );
}

export default async function AdminMediaPage({
  searchParams
}: {
  searchParams: Promise<{ kind?: string; error?: string; deleted?: string; q?: string; sort?: string; productId?: string }>;
}) {
  const { kind = "all", error, deleted, q, sort, productId } = await searchParams;
  const query = q?.trim() ?? "";
  const selectedProductId = productId?.trim() ?? "";
  const {
    items: mediaItems,
    productOptions,
    selectedSort
  } = await getMediaLibraryData({
    kind,
    query,
    sort,
    productId: selectedProductId
  });
  const preservedQueryString = buildMediaQueryString({
    kind,
    q: query,
    sort: selectedSort,
    productId: selectedProductId
  });

  return (
    <AdminShell title="媒體庫" description="统一管理公开图片、影片和附件资源。">
      {deleted === "1" ? <AdminToast message="媒体删除成功。" /> : null}
      {error ? <AdminToast type="error" message="媒体不存在或操作失败，请稍后再试。" /> : null}
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-card p-4">
          <div><h2 className="font-semibold">全部媒体</h2><p className="mt-1 text-sm text-muted-foreground">上传、查找、编辑并复制公开资源 URL。</p></div>
          <Button asChild><Link href="/admin/media/upload">上传媒体</Link></Button>
        </div>
        <form action="/admin/media" className="grid gap-3 rounded-md border bg-card p-4 xl:grid-cols-[minmax(0,1.6fr)_220px_220px_220px_auto]">
          <label className="space-y-2 text-sm">
            <span className="font-medium">搜尋媒體</span>
            <input
              name="q"
              defaultValue={query}
              placeholder="按檔名、標題、alt、caption 或商品名稱搜尋"
              className="h-10 w-full rounded-md border bg-background px-3"
            />
          </label>
          <label className="space-y-2 text-sm">
            <span className="font-medium">媒體類型</span>
            <select
              name="kind"
              defaultValue={kind}
              className="h-10 w-full rounded-md border bg-background px-3"
            >
              <option value="all">全部</option>
              <option value="image">圖片</option>
              <option value="video">影片</option>
              <option value="attachment">附件</option>
            </select>
          </label>
          <label className="space-y-2 text-sm">
            <span className="font-medium">所屬商品</span>
            <select
              name="productId"
              defaultValue={selectedProductId}
              className="h-10 w-full rounded-md border bg-background px-3"
            >
              <option value="">全部商品</option>
              {productOptions.map((option) => (
                <option key={option.productId} value={option.productId}>
                  {option.productTitle} ({option.count})
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-2 text-sm">
            <span className="font-medium">排序方式</span>
            <select
              name="sort"
              defaultValue={selectedSort}
              className="h-10 w-full rounded-md border bg-background px-3"
            >
              {sortOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-end gap-2">
            <Button type="submit">套用</Button>
            {(query || kind !== "all" || selectedProductId || selectedSort !== "latest") ? (
              <Button asChild type="button" variant="outline">
                <Link href="/admin/media">清除</Link>
              </Button>
            ) : null}
          </div>
        </form>

        <div className="flex flex-wrap gap-2">
          {filters.map((filter) => (
            <Button
              key={filter.value}
              asChild
              variant={kind === filter.value || (!kind && filter.value === "all") ? "default" : "outline"}
              size="sm"
            >
              <Link
                href={`/admin/media${buildMediaQueryString({
                  kind: filter.value,
                  q: query,
                  sort: selectedSort,
                  productId: selectedProductId
                })}`}
              >
                {filter.label}
              </Link>
            </Button>
          ))}
        </div>

        {error ? (
          <div className="rounded-md border bg-muted p-3 text-sm text-muted-foreground">
            媒體不存在或操作失敗，請稍後再試。
          </div>
        ) : null}

        {mediaItems.length === 0 ? (
          <p className="rounded-md border p-5 text-sm text-muted-foreground">暫無媒體</p>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-7">
            {mediaItems.map((item) => (
              <article key={`${item.kind}-${item.id}`} className="overflow-hidden rounded-md border bg-card">
                <div className="aspect-square overflow-hidden bg-muted/40 p-1">
                  {mediaPreview(item.kind, item.url, item.alt || item.displayName)}
                </div>
                <div className="space-y-2 p-2 text-xs">
                  <h2 className="line-clamp-2 break-words font-medium" title={item.displayName}>
                    {item.displayName}
                  </h2>
                  <p className="text-muted-foreground">類型：{kindLabels[item.kind]}</p>
                  <p className="text-muted-foreground">大小：{formatFileSize(item.size)}</p>
                  {item.kind === "image" ? <p className={item.imageOptimization ? "text-emerald-700" : "text-amber-700"}>{item.imageOptimization ? "已生成优化图" : "未生成优化图"}</p> : null}
                  <p className="line-clamp-2 break-words text-muted-foreground" title={item.productTitle}>
                    关联：{item.productTitle}
                  </p>
                  <p className="text-muted-foreground">
                    上傳時間：{formatDateTime(item.createdAt)}
                  </p>
                  <div className="flex gap-2">
                    <Button asChild variant="outline" size="sm" className="h-7 flex-1 text-xs">
                      <Link href={`/admin/media/${detailKinds[item.kind]}/${item.id}${preservedQueryString}`}>
                        查看 / 编辑
                      </Link>
                    </Button>
                    <CopyMediaSnippetButton
                      text={item.publicUrl}
                      label="複製 URL"
                      size="sm"
                      className="h-7 text-xs"
                    />
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
