/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { Button } from "@/components/ui/button";
import { deleteMedia, updateMedia } from "@/lib/admin/media-actions";
import { getMediaItem, type MediaKind } from "@/lib/admin/media-library";

const kindLabels: Record<MediaKind, string> = {
  image: "图片",
  video: "视频",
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
      <img
        src={url}
        alt={alt || "媒体图片"}
        className="max-h-[520px] w-full rounded-md border object-contain"
      />
    );
  }

  if (kind === "video") {
    return (
      <video
        src={url}
        controls
        className="max-h-[520px] w-full rounded-md border bg-black"
      />
    );
  }

  return (
    <div className="flex min-h-64 items-center justify-center rounded-md border bg-muted text-muted-foreground">
      附件预览暂不可用
    </div>
  );
}

export default async function AdminMediaDetailPage({
  params
}: {
  params: Promise<{ kind: string; id: string }>;
}) {
  const { kind: kindParam, id } = await params;
  const mediaKind = readRouteKind(kindParam);
  if (!mediaKind) {
    notFound();
  }

  const item = await getMediaItem(mediaKind, id);
  if (!item) {
    notFound();
  }
  const detailPath = `/admin/media/${mediaKindToRouteKind[item.kind]}/${item.id}`;

  return (
    <AdminShell
      title="媒体详情"
      description="查看、编辑和删除产品媒体信息。"
      callbackUrl={detailPath}
    >
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <section className="space-y-4">
          {preview(item.kind, item.url, item.alt)}

          <div className="overflow-x-auto rounded-md border">
            <table className="w-full min-w-[680px] text-left text-sm">
              <tbody>
                <tr className="border-b">
                  <th className="w-36 bg-muted/50 px-3 py-2 font-medium">文件 URL</th>
                  <td className="px-3 py-2">
                    <code className="break-all text-xs">{item.url}</code>
                  </td>
                </tr>
                <tr className="border-b">
                  <th className="bg-muted/50 px-3 py-2 font-medium">物理文件名</th>
                  <td className="px-3 py-2">{item.fileName}</td>
                </tr>
                <tr className="border-b">
                  <th className="bg-muted/50 px-3 py-2 font-medium">文件类型</th>
                  <td className="px-3 py-2">{kindLabels[item.kind]}</td>
                </tr>
                <tr className="border-b">
                  <th className="bg-muted/50 px-3 py-2 font-medium">所属产品</th>
                  <td className="px-3 py-2">{item.productTitle}</td>
                </tr>
                <tr>
                  <th className="bg-muted/50 px-3 py-2 font-medium">创建时间</th>
                  <td className="px-3 py-2">{item.createdAt.toLocaleString("zh-CN")}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <aside className="space-y-4">
          <form action={updateMedia} className="space-y-3 rounded-md border bg-card p-4">
            <input type="hidden" name="kind" value={item.kind} />
            <input type="hidden" name="id" value={item.id} />
            <input type="hidden" name="productId" value={item.productId} />

            <label className="block space-y-1 text-sm">
              <span className="font-medium">文件名</span>
              <input
                name="displayName"
                defaultValue={item.displayName}
                className="w-full rounded-md border bg-background px-3 py-2"
              />
              <span className="text-xs text-muted-foreground">
                这里保存为展示文件名，不重命名服务器文件。
              </span>
            </label>

            <label className="block space-y-1 text-sm">
              <span className="font-medium">替代文本 alt</span>
              <input
                name="alt"
                defaultValue={item.alt}
                className="w-full rounded-md border bg-background px-3 py-2"
              />
            </label>

            <label className="block space-y-1 text-sm">
              <span className="font-medium">标题 title</span>
              <input
                name="title"
                defaultValue={item.title}
                className="w-full rounded-md border bg-background px-3 py-2"
              />
            </label>

            <label className="block space-y-1 text-sm">
              <span className="font-medium">说明文字 caption</span>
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

            <Button type="submit" className="w-full">保存媒体信息</Button>
          </form>

          <div className="space-y-3 rounded-md border bg-card p-4">
            <Button asChild variant="outline" className="w-full">
              <a href={item.url} download>
                下载
              </a>
            </Button>
            <Button asChild variant="outline" className="w-full">
              <Link href="/admin/media">返回媒体库</Link>
            </Button>
            <form action={deleteMedia}>
              <input type="hidden" name="kind" value={item.kind} />
              <input type="hidden" name="id" value={item.id} />
              <input type="hidden" name="productId" value={item.productId} />
              <Button type="submit" variant="destructive" className="w-full">
                确认删除媒体
              </Button>
            </form>
          </div>
        </aside>
      </div>
    </AdminShell>
  );
}
