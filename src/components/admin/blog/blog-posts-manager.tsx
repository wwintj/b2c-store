"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  archiveBlogPost,
  bulkUpdateBlogPosts,
  duplicateBlogPost,
  restoreBlogPost,
  toggleBlogPostStatus
} from "@/lib/admin/blog-actions";

export type AdminBlogPostRow = {
  id: string;
  title: string;
  slug: string;
  status: string;
  statusLabel: string;
  categoryName: string;
  tagNames: string[];
  completedLocales: string[];
  seoStatus: string;
  seoComplete: boolean;
  publishedAt: string;
  updatedAt: string;
};

export function BlogPostsManager({ posts, archivedView }: { posts: AdminBlogPostRow[]; archivedView: boolean }) {
  const router = useRouter();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkAction, setBulkAction] = useState("");
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const allSelected = useMemo(() => posts.length > 0 && posts.every((post) => selectedIds.includes(post.id)), [posts, selectedIds]);

  useEffect(() => {
    setSelectedIds([]);
    setFeedback(null);
  }, [posts]);

  function toggle(id: string) {
    setSelectedIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  function applyBulkAction() {
    if (!selectedIds.length) { setFeedback({ type: "error", message: "請先選擇文章。" }); return; }
    if (!bulkAction) { setFeedback({ type: "error", message: "請選擇批量操作。" }); return; }
    if (bulkAction === "archive" && !window.confirm("確認將選中文章移入回收站？")) return;
    startTransition(async () => {
      const data = new FormData();
      data.set("action", bulkAction);
      selectedIds.forEach((id) => data.append("ids", id));
      const result = await bulkUpdateBlogPosts(data);
      setFeedback({ type: result.ok ? "success" : "error", message: result.message });
      if (result.ok) { setSelectedIds([]); setBulkAction(""); router.refresh(); }
    });
  }

  function runSingle(id: string, operation: "archive" | "restore") {
    if (operation === "archive" && !window.confirm("確認將這篇文章移入回收站？")) return;
    startTransition(async () => {
      const data = new FormData();
      data.set("id", id);
      const result = operation === "archive" ? await archiveBlogPost(data) : await restoreBlogPost(data);
      setFeedback({ type: result.ok ? "success" : "error", message: result.message });
      if (result.ok) { setSelectedIds((current) => current.filter((item) => item !== id)); router.refresh(); }
    });
  }

  function Actions({ post }: { post: AdminBlogPostRow }) {
    if (archivedView) {
      return <div className="flex flex-wrap gap-2"><Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => runSingle(post.id, "restore")}>恢復為草稿</Button><form action={duplicateBlogPost}><input type="hidden" name="id" value={post.id} /><Button size="sm" variant="outline">複製</Button></form></div>;
    }
    return <div className="flex flex-wrap gap-2"><Button asChild size="sm" variant="outline"><Link href={`/admin/blog/posts/${post.id}/edit`}>編輯</Link></Button>{post.status === "published" ? <Button asChild size="sm" variant="ghost"><Link href={`/blog/${post.slug}`} target="_blank">查看</Link></Button> : null}<form action={toggleBlogPostStatus}><input type="hidden" name="id" value={post.id} /><Button size="sm" variant="outline">{post.status === "published" ? "轉草稿" : "發布"}</Button></form><form action={duplicateBlogPost}><input type="hidden" name="id" value={post.id} /><Button size="sm" variant="outline">複製</Button></form><Button type="button" size="sm" variant="destructive" disabled={pending} onClick={() => runSingle(post.id, "archive")}>移入回收站</Button></div>;
  }

  if (!posts.length) return <p className="rounded-md border p-5 text-sm text-muted-foreground">暫無博客文章。</p>;

  return <div className="space-y-4">
    {!archivedView ? <div className="flex flex-col gap-3 rounded-md border bg-card p-4 sm:flex-row sm:items-center"><select value={bulkAction} onChange={(event) => setBulkAction(event.target.value)} className="h-10 rounded-md border bg-background px-3"><option value="">批量操作</option><option value="publish">批量發布</option><option value="draft">批量轉草稿</option><option value="archive">批量移入回收站</option></select><Button type="button" variant="outline" disabled={pending} onClick={applyBulkAction}>應用</Button><span className="text-sm text-muted-foreground">已選擇 {selectedIds.length} 篇</span></div> : null}
    {feedback ? <div role={feedback.type === "error" ? "alert" : "status"} className={feedback.type === "success" ? "rounded-md border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" : "rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"}>{feedback.message}</div> : null}

    <div className="hidden overflow-x-auto rounded-md border lg:block"><table className="w-full min-w-[1220px] text-left text-sm"><thead className="bg-muted/50"><tr><th className="px-3 py-2"><input type="checkbox" checked={allSelected} onChange={() => setSelectedIds(allSelected ? [] : posts.map((post) => post.id))} aria-label="全選文章" /></th><th className="px-3 py-2">標題</th><th className="px-3 py-2">狀態</th><th className="px-3 py-2">分類</th><th className="px-3 py-2">標籤</th><th className="px-3 py-2">語言</th><th className="px-3 py-2">SEO</th><th className="px-3 py-2">發布時間</th><th className="px-3 py-2">更新時間</th><th className="px-3 py-2">操作</th></tr></thead><tbody>{posts.map((post) => <tr key={post.id} className="border-t align-top"><td className="px-3 py-3"><input type="checkbox" checked={selectedIds.includes(post.id)} onChange={() => toggle(post.id)} aria-label={`選擇文章 ${post.title}`} /></td><td className="px-3 py-3 font-medium">{post.title}<p className="mt-1 font-mono text-xs font-normal text-muted-foreground">{post.slug}</p></td><td className="px-3 py-3"><span className={post.status === "published" ? "rounded-full bg-emerald-100 px-2 py-1 text-xs text-emerald-700" : post.status === "archived" ? "rounded-full bg-slate-200 px-2 py-1 text-xs text-slate-700" : "rounded-full bg-amber-100 px-2 py-1 text-xs text-amber-700"}>{post.statusLabel}</span></td><td className="px-3 py-3">{post.categoryName}</td><td className="px-3 py-3"><div className="flex max-w-48 flex-wrap gap-1">{post.tagNames.slice(0, 3).map((name) => <span key={name} className="rounded-full bg-muted px-2 py-1 text-xs">{name}</span>)}{post.tagNames.length > 3 ? <span className="rounded-full bg-muted px-2 py-1 text-xs">+{post.tagNames.length - 3}</span> : null}</div></td><td className="px-3 py-3 text-xs"><strong>{post.completedLocales.length}/6</strong><p className="mt-1 text-muted-foreground">{post.completedLocales.join(" · ") || "—"}</p></td><td className={post.seoComplete ? "px-3 py-3 text-emerald-700" : "px-3 py-3 text-amber-700"}>{post.seoStatus}</td><td className="px-3 py-3">{post.publishedAt}</td><td className="px-3 py-3">{post.updatedAt}</td><td className="px-3 py-3"><Actions post={post} /></td></tr>)}</tbody></table></div>

    <div className="grid gap-4 lg:hidden">{posts.map((post) => <article key={post.id} className="space-y-4 rounded-md border bg-card p-4"><div className="flex items-start gap-3"><input type="checkbox" checked={selectedIds.includes(post.id)} onChange={() => toggle(post.id)} aria-label={`選擇文章 ${post.title}`} className="mt-1" /><div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-2"><h2 className="font-semibold">{post.title}</h2><span className="shrink-0 rounded-full bg-muted px-2 py-1 text-xs">{post.statusLabel}</span></div><p className="mt-1 truncate font-mono text-xs text-muted-foreground">{post.slug}</p></div></div><dl className="grid grid-cols-2 gap-3 text-sm"><div><dt className="text-muted-foreground">分類</dt><dd>{post.categoryName}</dd></div><div><dt className="text-muted-foreground">語言</dt><dd>{post.completedLocales.length}/6</dd></div><div><dt className="text-muted-foreground">SEO</dt><dd className={post.seoComplete ? "text-emerald-700" : "text-amber-700"}>{post.seoStatus}</dd></div><div><dt className="text-muted-foreground">更新時間</dt><dd>{post.updatedAt}</dd></div></dl>{post.tagNames.length ? <div className="flex flex-wrap gap-1">{post.tagNames.slice(0, 3).map((name) => <span key={name} className="rounded-full bg-muted px-2 py-1 text-xs">{name}</span>)}</div> : null}<Actions post={post} /></article>)}</div>
  </div>;
}
