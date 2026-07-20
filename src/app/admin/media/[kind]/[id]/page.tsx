/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { CopyMediaSnippetButton } from "@/components/admin/copy-media-snippet-button";
import { LocalizedMediaSeoEditor } from "@/components/admin/localized-media-seo-editor";
import { MediaDeleteButton } from "@/components/admin/media-delete-button";
import { MediaFileInfoForm } from "@/components/admin/media-file-info-form";
import { MediaImageOptimizationButton } from "@/components/admin/media-image-optimization-button";
import { Button } from "@/components/ui/button";
import { getMediaItem, type MediaKind } from "@/lib/admin/media-library";
import { getSiteLanguageSettings } from "@/lib/settings/site-language-settings";

const kindLabels: Record<MediaKind, string> = { image: "图片", video: "视频", attachment: "附件" };
const routeKindToMediaKind: Record<string, MediaKind> = { images: "image", videos: "video", attachments: "attachment" };
const mediaKindToRouteKind: Record<MediaKind, string> = { image: "images", video: "videos", attachment: "attachments" };
const sourceLabels = { library: "媒体库资产", productImage: "产品图片", productMetadata: "产品媒体" } as const;

function preview(kind: MediaKind, url: string, alt: string) {
  if (kind === "image") {
    return <div className="flex min-h-80 items-center justify-center rounded-xl border bg-muted/20 p-4"><img src={url} alt={alt || "媒体图片预览"} className="max-h-[560px] w-full rounded-lg bg-background object-contain" /></div>;
  }
  if (kind === "video") {
    return <div className="rounded-xl border bg-slate-950 p-4"><video src={url} controls className="max-h-[560px] w-full rounded-lg bg-black" /></div>;
  }
  return <div className="flex min-h-72 flex-col items-center justify-center gap-3 rounded-xl border bg-muted/20 p-6 text-center"><strong>附件预览</strong><p className="max-w-md text-sm text-muted-foreground">此类型不提供内嵌预览，可在新窗口打开检查。</p><Button asChild variant="outline"><a href={url} target="_blank" rel="noopener noreferrer">在新窗口打开</a></Button></div>;
}

function formatFileSize(size: number | null) {
  if (typeof size !== "number" || !Number.isFinite(size) || size < 0) return "未知";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  if (size < 1024 * 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  return `${(size / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

export default async function AdminMediaDetailPage({
  params,
  searchParams
}: {
  params: Promise<{ kind: string; id: string }>;
  searchParams: Promise<{ kind?: string; q?: string; sort?: string; productId?: string }>;
}) {
  const { kind: kindParam, id } = await params;
  const query = await searchParams;
  const mediaKind = routeKindToMediaKind[kindParam];
  if (!mediaKind) notFound();
  const [item, languageSettings] = await Promise.all([getMediaItem(mediaKind, id), getSiteLanguageSettings()]);
  if (!item) notFound();

  const detailPath = `/admin/media/${mediaKindToRouteKind[item.kind]}/${item.id}`;
  const backParams = new URLSearchParams();
  if (query.kind?.trim() && query.kind !== "all") backParams.set("kind", query.kind.trim());
  if (query.q?.trim()) backParams.set("q", query.q.trim());
  if (query.sort?.trim() && query.sort !== "latest") backParams.set("sort", query.sort.trim());
  if (query.productId?.trim()) backParams.set("productId", query.productId.trim());
  const backHref = `/admin/media${backParams.toString() ? `?${backParams.toString()}` : ""}`;
  const optimizableImage = item.kind === "image" && /\.(?:jpe?g|png|webp)(?:\?|$)/i.test(item.url);
  const productReferences = item.reliableReferences.filter((reference): reference is typeof reference & { productId: string } => reference.type === "product" && Boolean(reference.productId));

  return (
    <AdminShell title="媒体详情" description="先维护文件公共信息，再集中完成多语言图片 SEO。" callbackUrl={detailPath}>
      <div className="mb-5 flex flex-wrap gap-2">
        <Button asChild variant="outline"><Link href={backHref}>返回媒体库</Link></Button>
        <Button asChild variant="outline"><a href={item.url} download>下载文件</a></Button>
      </div>

      <section className="grid gap-6 rounded-xl border bg-card p-5 shadow-sm xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div>{preview(item.kind, item.url, item.alt)}</div>
        <div className="min-w-0 space-y-5">
          <div><h2 className="text-lg font-semibold">文件公共信息</h2><p className="mt-1 text-sm text-muted-foreground">这些字段为全局信息，不按语言拆分。</p></div>
          <MediaFileInfoForm id={item.id} productId={item.productId} source={item.source} initialDisplayName={item.displayName} initialRecommendedFileName={item.recommendedFileName} />
          <dl className="grid gap-x-4 gap-y-3 border-t pt-4 text-sm sm:grid-cols-[140px_minmax(0,1fr)]">
            <dt className="font-medium text-muted-foreground">实际文件名</dt><dd className="break-all">{item.fileName}</dd>
            <dt className="font-medium text-muted-foreground">原始文件名</dt><dd className="break-all">{item.originalFileName || "未知"}</dd>
            <dt className="font-medium text-muted-foreground">MIME Type</dt><dd>{item.contentType || kindLabels[item.kind]}</dd>
            <dt className="font-medium text-muted-foreground">文件大小</dt><dd>{formatFileSize(item.size)}</dd>
            <dt className="font-medium text-muted-foreground">创建时间</dt><dd>{item.createdAt.toLocaleString("zh-CN")}</dd>
            <dt className="font-medium text-muted-foreground">图片来源</dt><dd>{sourceLabels[item.source]}</dd>
            <dt className="font-medium text-muted-foreground">公开 URL</dt><dd className="min-w-0"><code className="block break-all rounded bg-muted px-2 py-1 text-xs">{item.publicUrl}</code><div className="mt-2 flex gap-2"><CopyMediaSnippetButton text={item.publicUrl} label="复制 URL" /><Button asChild size="sm" variant="outline"><a href={item.publicUrl} target="_blank" rel="noopener noreferrer">打开</a></Button></div></dd>
          </dl>
        </div>
      </section>

      {item.kind === "image" && (item.source === "library" || item.source === "productImage") ? (
        <div className="mt-6">
          <LocalizedMediaSeoEditor
            id={item.id}
            productId={item.productId}
            source={item.source}
            initialLocalizedSeo={item.localizedSeo}
            legacyValues={{ alt: item.alt, title: item.title, caption: item.caption, description: item.description }}
            recommendedFileName={item.recommendedFileName}
            enabledLocales={languageSettings.enabledLocales}
            defaultLocale={languageSettings.defaultLocale}
            showRecommendedFileName={false}
          />
        </div>
      ) : null}

      {item.kind === "image" ? (
        <details className="mt-6 rounded-xl border bg-card">
          <summary className="cursor-pointer px-5 py-4 font-semibold">图片优化与技术信息</summary>
          <div className="space-y-4 border-t p-5">
            <p className="text-sm text-muted-foreground">原图永久保留；前台按使用场景选择 WebP 优化版本，缺失时自动回退原图。</p>
            {item.imageOptimization ? <div className="space-y-3 text-sm"><p>原图：{item.imageOptimization.original.width} × {item.imageOptimization.original.height}，{formatFileSize(item.imageOptimization.original.sizeBytes)}</p><div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left"><thead><tr className="border-b"><th className="py-2">用途</th><th>尺寸</th><th>大小</th><th>URL</th></tr></thead><tbody>{Object.entries(item.imageOptimization.variants).map(([name, variant]) => variant ? <tr key={name} className="border-b last:border-0"><td className="py-2 font-medium">{name}</td><td>{variant.width} × {variant.height}</td><td>{formatFileSize(variant.sizeBytes)}</td><td><code className="break-all text-xs">{variant.url}</code></td></tr> : null)}</tbody></table></div></div> : <p className="text-sm text-muted-foreground">此图片尚未生成优化版本。</p>}
            {optimizableImage ? <MediaImageOptimizationButton id={item.id} productId={item.productId} source={item.source} /> : <p className="text-sm text-muted-foreground">GIF / SVG 保留原图并跳过 WebP 优化。</p>}
          </div>
        </details>
      ) : null}

      <details className="mt-6 rounded-xl border bg-card">
        <summary className="cursor-pointer px-5 py-4 font-semibold">图片使用位置</summary>
        <div className="space-y-3 border-t p-5 text-sm">
          {item.sourceFlags.independentMedia ? <p><span className="font-medium">媒体库资产：</span>是</p> : null}
          {productReferences.map((reference) => <p key={reference.productId}><span className="font-medium">产品：</span><Link href={`/admin/products/${reference.productId}/edit`} className="text-primary hover:underline">{reference.label}</Link>{item.source === "productImage" ? " · 用途：产品图片" : ""}</p>)}
          {productReferences.length ? <p><span className="font-medium">关联产品数量：</span>{productReferences.length}</p> : null}
          {!item.sourceFlags.independentMedia && productReferences.length === 0 ? <p className="text-muted-foreground">当前无法通过可靠 ID 确认其他使用位置。</p> : null}
        </div>
      </details>

      <details className="mt-6 rounded-xl border border-red-300 bg-red-50/40">
        <summary className="cursor-pointer px-5 py-4 font-semibold text-red-800">危险操作</summary>
        <div className="space-y-3 border-t border-red-200 p-5"><p className="text-sm text-red-800">删除媒体可能使引用该文件的产品或页面无法显示。操作前会再次确认，现有权限与文件清理规则保持不变。</p><div className="max-w-sm"><MediaDeleteButton kind={item.kind} id={item.id} productId={item.productId} source={item.source} /></div></div>
      </details>
    </AdminShell>
  );
}
