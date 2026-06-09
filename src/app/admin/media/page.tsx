/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { Button } from "@/components/ui/button";
import { getMediaLibrary } from "@/lib/admin/media-library";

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
  searchParams: Promise<{ kind?: string; error?: string }>;
}) {
  const { kind = "all", error } = await searchParams;
  const mediaItems = await getMediaLibrary(kind);

  return (
    <AdminShell title="媒體" description="查看產品圖片、影片和附件。">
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
            媒體不存在或操作失敗，請稍後再試。
          </div>
        ) : null}

        {mediaItems.length === 0 ? (
          <p className="rounded-md border p-5 text-sm text-muted-foreground">暫無媒體</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 2xl:grid-cols-[repeat(9,minmax(0,1fr))]">
            {mediaItems.map((item) => (
              <article key={`${item.kind}-${item.id}`} className="overflow-hidden rounded-md border bg-card">
                <div className="aspect-square overflow-hidden bg-muted/40 p-1">
                  {mediaPreview(item.kind, item.url, item.alt || item.displayName)}
                </div>
                <div className="space-y-1.5 p-2 text-xs">
                  <h2 className="line-clamp-2 break-words font-medium" title={item.displayName}>
                    {item.displayName}
                  </h2>
                  <p className="text-muted-foreground">類型：{kindLabels[item.kind]}</p>
                  <p className="line-clamp-2 break-words text-muted-foreground" title={item.productTitle}>
                    所屬產品：{item.productTitle}
                  </p>
                  <p className="text-muted-foreground">
                    上傳時間：{formatDateTime(item.createdAt)}
                  </p>
                  <Button asChild variant="outline" size="sm" className="h-7 w-full text-xs">
                    <Link href={`/admin/media/${detailKinds[item.kind]}/${item.id}`}>查看詳情</Link>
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
