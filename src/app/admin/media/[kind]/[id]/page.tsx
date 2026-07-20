/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { CopyMediaSnippetButton } from "@/components/admin/copy-media-snippet-button";
import { MediaImageOptimizationButton } from "@/components/admin/media-image-optimization-button";
import { AdminToast } from "@/components/admin/admin-toast";
import { MediaDeleteButton } from "@/components/admin/media-delete-button";
import { LocalizedMediaSeoEditor } from "@/components/admin/localized-media-seo-editor";
import { Button } from "@/components/ui/button";
import { updateMedia } from "@/lib/admin/media-actions";
import { getMediaItem, type MediaKind } from "@/lib/admin/media-library";
import { getSiteLanguageSettings } from "@/lib/settings/site-language-settings";

const kindLabels: Record<MediaKind, string> = {
  image: "圖片",
  video: "影片",
  attachment: "附件"
};

const routeKindToMediaKind: Record<string, MediaKind> = {
  images: "image",
  videos: "video",
  attachments: "attachment"
};

const mediaKindToRouteKind: Record<MediaKind, string> = {
  image: "images",
  video: "videos",
  attachment: "attachments"
};

function readRouteKind(value: string) {
  return routeKindToMediaKind[value] ?? null;
}

function preview(kind: MediaKind, url: string, alt: string) {
  if (kind === "image") {
    return (
      <div className="rounded-xl border bg-gradient-to-br from-muted/60 via-background to-muted/20 p-4 shadow-sm">
        <img
          src={url}
          alt={alt || "媒體圖片"}
          className="max-h-[560px] w-full rounded-lg border bg-background object-contain"
        />
      </div>
    );
  }

  if (kind === "video") {
    return (
      <div className="rounded-xl border bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 p-4 shadow-sm">
        <video
          src={url}
          controls
          className="max-h-[560px] w-full rounded-lg border border-white/10 bg-black"
        />
      </div>
    );
  }

  return (
    <div className="flex min-h-72 flex-col items-center justify-center gap-3 rounded-xl border bg-gradient-to-br from-muted/60 via-background to-muted/20 p-6 text-center shadow-sm">
      <div className="rounded-full border bg-background px-4 py-2 text-sm font-medium">
        附件預覽
      </div>
      <p className="max-w-md text-sm text-muted-foreground">
        此類型目前不提供內嵌預覽，你可以直接複製公開 URL 或下載檔案檢查內容。
      </p>
      <Button asChild variant="outline">
        <a href={url} target="_blank" rel="noopener noreferrer">
          在新分頁開啟
        </a>
      </Button>
    </div>
  );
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

export default async function AdminMediaDetailPage({
  params,
  searchParams
}: {
  params: Promise<{ kind: string; id: string }>;
  searchParams: Promise<{ kind?: string; q?: string; sort?: string; productId?: string; saved?: string; saveError?: string }>;
}) {
  const { kind: kindParam, id } = await params;
  const detailSearchParams = await searchParams;
  const mediaKind = readRouteKind(kindParam);
  if (!mediaKind) {
    notFound();
  }

  const [item, languageSettings] = await Promise.all([
    getMediaItem(mediaKind, id),
    getSiteLanguageSettings()
  ]);
  if (!item) {
    notFound();
  }
  const detailPath = `/admin/media/${mediaKindToRouteKind[item.kind]}/${item.id}`;
  const backParams = new URLSearchParams();
  if (detailSearchParams.kind?.trim() && detailSearchParams.kind !== "all") {
    backParams.set("kind", detailSearchParams.kind.trim());
  }
  if (detailSearchParams.q?.trim()) {
    backParams.set("q", detailSearchParams.q.trim());
  }
  if (detailSearchParams.sort?.trim() && detailSearchParams.sort !== "latest") {
    backParams.set("sort", detailSearchParams.sort.trim());
  }
  if (detailSearchParams.productId?.trim()) {
    backParams.set("productId", detailSearchParams.productId.trim());
  }
  const backHref = `/admin/media${backParams.toString() ? `?${backParams.toString()}` : ""}`;
  const optimizableImage = item.kind === "image" && /\.(?:jpe?g|png|webp)(?:\?|$)/i.test(item.url);
  const productReferences = item.references.filter(
    (reference): reference is typeof reference & { productId: string } =>
      reference.type === "product" && Boolean(reference.productId)
  );

  return (
    <AdminShell
      title="媒體詳情"
      description="查看、编辑和管理公开媒体信息。"
      callbackUrl={detailPath}
    >
      {detailSearchParams.saved === "1" ? <AdminToast message="媒体信息保存成功。" /> : null}
      {detailSearchParams.saveError === "1" ? <AdminToast type="error" message="媒体信息保存失败，请稍后再试。" /> : null}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <section className="space-y-4">
          {preview(item.kind, item.url, item.alt)}

          <div className="rounded-md border bg-card p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h2 className="text-base font-semibold">公開訪問 URL</h2>
                <code className="mt-2 block break-all rounded bg-muted px-3 py-2 text-xs">
                  {item.publicUrl}
                </code>
              </div>
              <div className="flex gap-2">
                <CopyMediaSnippetButton text={item.publicUrl} label="複製 URL" />
                <Button asChild variant="outline">
                  <a href={item.publicUrl} target="_blank" rel="noopener noreferrer">
                    打開
                  </a>
                </Button>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto rounded-md border">
            <table className="w-full min-w-[680px] text-left text-sm">
              <tbody>
                <tr className="border-b">
                  <th className="w-36 bg-muted/50 px-3 py-2 font-medium">檔案 URL</th>
                  <td className="px-3 py-2">
                    <code className="break-all text-xs">{item.url}</code>
                  </td>
                </tr>
                <tr className="border-b">
                  <th className="bg-muted/50 px-3 py-2 font-medium">實體檔名</th>
                  <td className="px-3 py-2">{item.fileName}</td>
                </tr>
                <tr className="border-b">
                  <th className="bg-muted/50 px-3 py-2 font-medium">MIME 類型</th>
                  <td className="px-3 py-2">{item.contentType || kindLabels[item.kind]}</td>
                </tr>
                <tr className="border-b">
                  <th className="bg-muted/50 px-3 py-2 font-medium">檔案大小</th>
                  <td className="px-3 py-2">{formatFileSize(item.size)}</td>
                </tr>
                <tr className="border-b">
                  <th className="bg-muted/50 px-3 py-2 font-medium">媒體引用</th>
                  <td className="px-3 py-2">
                    <div className="space-y-1">
                      {item.sourceFlags.independentMedia ? <p>独立媒体</p> : null}
                      {productReferences.map((reference) => (
                        <Link
                          key={reference.productId}
                          href={`/admin/products/${reference.productId}/edit`}
                          className="block text-primary hover:underline"
                        >
                          产品：{reference.label}
                        </Link>
                      ))}
                      {!item.sourceFlags.independentMedia && productReferences.length === 0 ? (
                        <p className="text-muted-foreground">未关联</p>
                      ) : null}
                    </div>
                  </td>
                </tr>
                <tr>
                  <th className="bg-muted/50 px-3 py-2 font-medium">建立時間</th>
                  <td className="px-3 py-2">{item.createdAt.toLocaleString("zh-TW")}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {item.kind === "image" ? (
            <section className="space-y-3 rounded-md border bg-card p-4">
              <div>
                <h2 className="font-semibold">响应式图片优化</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  原图永久保留；前台会按使用场景选择 WebP 优化图，缺失时自动回退原图。
                </p>
              </div>
              {item.imageOptimization ? (
                <div className="space-y-3 text-sm">
                  <p>
                    原图：{item.imageOptimization.original.width} × {item.imageOptimization.original.height}，
                    {formatFileSize(item.imageOptimization.original.sizeBytes)}
                  </p>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[560px] text-left text-sm">
                      <thead><tr className="border-b"><th className="py-2">用途</th><th>尺寸</th><th>大小</th><th>URL</th></tr></thead>
                      <tbody>
                        {Object.entries(item.imageOptimization.variants).map(([name, variant]) => variant ? (
                          <tr key={name} className="border-b last:border-0">
                            <td className="py-2 font-medium">{name}</td>
                            <td>{variant.width} × {variant.height}</td>
                            <td>{formatFileSize(variant.sizeBytes)}</td>
                            <td><code className="break-all text-xs">{variant.url}</code></td>
                          </tr>
                        ) : null)}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : <p className="text-sm text-muted-foreground">此图片尚未生成优化版本。</p>}
              {optimizableImage ? <MediaImageOptimizationButton id={item.id} productId={item.productId} source={item.source} /> : <p className="text-sm text-muted-foreground">GIF / SVG 保留原图并跳过 WebP 优化。</p>}
            </section>
          ) : null}
        </section>

        <aside className="space-y-4">
          {item.kind === "image" && (item.source === "library" || item.source === "productImage") ? (
            <LocalizedMediaSeoEditor
              id={item.id}
              productId={item.productId}
              source={item.source}
              initialLocalizedSeo={item.localizedSeo}
              legacyValues={{ alt: item.alt, title: item.title, caption: item.caption, description: item.description }}
              recommendedFileName={item.recommendedFileName}
              enabledLocales={languageSettings.enabledLocales}
              defaultLocale={languageSettings.defaultLocale}
              refreshAfterSave
            />
          ) : null}
          <form action={updateMedia} className="space-y-3 rounded-md border bg-card p-4">
            <input type="hidden" name="kind" value={item.kind} />
            <input type="hidden" name="id" value={item.id} />
            <input type="hidden" name="productId" value={item.productId} />
            <input type="hidden" name="source" value={item.source} />

            <p className="rounded-md border bg-muted/30 p-2 text-xs text-muted-foreground">以下 ALT、Title、Caption、Description 为旧版全局兼容字段。新内容请优先保存到上方语言 Tab。</p>

            <label className="block space-y-1 text-sm">
              <span className="font-medium">顯示檔名</span>
              <input
                name="displayName"
                defaultValue={item.displayName}
                className="w-full rounded-md border bg-background px-3 py-2"
              />
              <span className="text-xs text-muted-foreground">
                這裡保存為展示檔名，不重命名伺服器檔案。
              </span>
            </label>

            <label className="block space-y-1 text-sm">
              <span className="font-medium">Recommended File Name</span>
              <input name="recommendedFileName" defaultValue={item.recommendedFileName} placeholder="推荐的 SEO 文件名（仅展示，不修改 URL）" className="w-full rounded-md border bg-background px-3 py-2" />
            </label>

            <label className="block space-y-1 text-sm">
              <span className="font-medium">替代文字 alt</span>
              <input
                name="alt"
                defaultValue={item.alt}
                className="w-full rounded-md border bg-background px-3 py-2"
              />
            </label>

            <label className="block space-y-1 text-sm">
              <span className="font-medium">標題 title</span>
              <input
                name="title"
                defaultValue={item.title}
                className="w-full rounded-md border bg-background px-3 py-2"
              />
            </label>

            <label className="block space-y-1 text-sm">
              <span className="font-medium">說明文字 caption</span>
              <input
                name="caption"
                defaultValue={item.caption}
                className="w-full rounded-md border bg-background px-3 py-2"
              />
            </label>

            <label className="block space-y-1 text-sm">
              <span className="font-medium">描述 description</span>
              <textarea
                name="description"
                defaultValue={item.description}
                rows={4}
                className="w-full rounded-md border bg-background px-3 py-2"
              />
            </label>

            <Button type="submit" className="w-full">儲存媒體資訊</Button>
          </form>

          <div className="space-y-3 rounded-md border bg-card p-4">
            <Button asChild variant="outline" className="w-full">
              <a href={item.url} download>
                下載
              </a>
            </Button>
            <Button asChild variant="outline" className="w-full">
              <Link href={backHref}>返回媒體庫</Link>
            </Button>
            <MediaDeleteButton kind={item.kind} id={item.id} productId={item.productId} source={item.source} />
          </div>
        </aside>
      </div>
    </AdminShell>
  );
}
