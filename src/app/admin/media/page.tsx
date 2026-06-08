/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { Button } from "@/components/ui/button";
import { getMediaLibrary } from "@/lib/admin/media-library";

const filters = [
  { href: "/admin/media", label: "全部", value: "all" },
  { href: "/admin/media?kind=image", label: "图片", value: "image" },
  { href: "/admin/media?kind=video", label: "视频", value: "video" },
  { href: "/admin/media?kind=attachment", label: "附件", value: "attachment" }
];

const kindLabels: Record<string, string> = {
  image: "图片",
  video: "视频",
  attachment: "附件"
};

const detailKinds: Record<string, string> = {
  image: "images",
  video: "videos",
  attachment: "attachments"
};

function mediaPreview(kind: string, url: string, alt: string) {
  if (kind === "image") {
    return (
      <img
        src={url}
        alt={alt || "媒体图片"}
        className="h-full w-full object-cover"
        loading="lazy"
      />
    );
  }

  return (
    <div className="flex h-full w-full items-center justify-center bg-muted text-sm text-muted-foreground">
      {kind === "video" ? "视频" : "附件"}
    </div>
  );
}

export default async function AdminMediaPage({
  searchParams
}: {
  searchParams: Promise<{ kind?: string; error?: string }>;
}) {
  const { kind = "all", error } = await searchParams;
  const mediaItems = await getMediaLibrary(kind);

  return (
    <AdminShell title="媒体" description="查看产品图片、视频和附件。">
      <div className="space-y-5">
        <div className="flex flex-wrap gap-2">
          {filters.map((filter) => (
            <Button
              key={filter.value}
              asChild
              variant={kind === filter.value || (!kind && filter.value === "all") ? "default" : "outline"}
              size="sm"
            >
              <Link href={filter.href}>{filter.label}</Link>
            </Button>
          ))}
        </div>

        {error ? (
          <div className="rounded-md border bg-muted p-3 text-sm text-muted-foreground">
            媒体不存在或操作失败，请稍后再试。
          </div>
        ) : null}

        {mediaItems.length === 0 ? (
          <p className="rounded-md border p-5 text-sm text-muted-foreground">暂无媒体</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {mediaItems.map((item) => (
              <article key={`${item.kind}-${item.id}`} className="overflow-hidden rounded-md border bg-card">
                <div className="aspect-[4/3] overflow-hidden">
                  {mediaPreview(item.kind, item.url, item.alt || item.displayName)}
                </div>
                <div className="space-y-2 p-4 text-sm">
                  <h2 className="truncate font-medium" title={item.displayName}>
                    {item.displayName}
                  </h2>
                  <p className="text-muted-foreground">类型：{kindLabels[item.kind]}</p>
                  <p className="truncate text-muted-foreground" title={item.productTitle}>
                    所属产品：{item.productTitle}
                  </p>
                  <p className="text-muted-foreground">
                    上传时间：{item.createdAt.toLocaleString("zh-CN")}
                  </p>
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/admin/media/${detailKinds[item.kind]}/${item.id}`}>查看详情</Link>
                  </Button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
