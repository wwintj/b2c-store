import type { Metadata } from "next";
import { StorefrontShell } from "@/components/storefront-shell";

export const metadata: Metadata = {
  title: "部落格 | B2C Store",
  description: "B2C Store 的文章、產品筆記與更新內容。正式文章系統尚未實現。"
};

const placeholderPosts = [
  {
    title: "產品選品筆記",
    summary: "後續可用於分享產品價值、使用情境與選品標準。"
  },
  {
    title: "數位商品交付規劃",
    summary: "未來會逐步完善受保護的數位檔案交付流程。"
  },
  {
    title: "服務型產品展示",
    summary: "服務型產品可用清楚的說明、價格與聯絡流程呈現。"
  }
];

export default function BlogPage() {
  return (
    <StorefrontShell>
      <section className="min-h-[calc(100vh-13rem)] space-y-8 py-12">
        <section className="max-w-3xl space-y-3">
          <p className="text-sm uppercase tracking-wide text-muted-foreground">部落格</p>
          <h1 className="text-4xl font-semibold">文章與更新內容即將推出。</h1>
          <p className="text-muted-foreground">
            正式 Blog / CMS 尚未實現。本頁目前作為文章首頁佔位，後續可放置產品指南、品牌更新與使用說明。
          </p>
        </section>

        <section className="grid gap-5 md:grid-cols-3">
          {placeholderPosts.map((post) => (
            <article key={post.title} className="rounded-md border bg-card p-5">
              <h2 className="font-semibold">{post.title}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{post.summary}</p>
            </article>
          ))}
        </section>

        <p className="rounded-md border bg-muted/30 p-4 text-sm text-muted-foreground">
          更多文章內容即將開放。
        </p>
      </section>
    </StorefrontShell>
  );
}
