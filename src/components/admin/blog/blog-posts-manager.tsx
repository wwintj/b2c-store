"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import {
  archiveBlogPost,
  bulkPermanentlyDeleteBlogPosts,
  bulkRestoreBlogPosts,
  bulkUpdateBlogPosts,
  duplicateBlogPost,
  permanentlyDeleteBlogPost,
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

export function BlogPostsManager({ posts, archivedView, emptyMessage = "暫無博客文章。" }: { posts: AdminBlogPostRow[]; archivedView: boolean; emptyMessage?: string }) {
  const router = useRouter();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkAction, setBulkAction] = useState("");
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ ids: string[]; label: string; bulk: boolean } | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [pending, startTransition] = useTransition();
  const allSelected = useMemo(() => posts.length > 0 && posts.every((post) => selectedIds.includes(post.id)), [posts, selectedIds]);

  useEffect(() => {
    setSelectedIds([]);
  }, [posts]);

  function toggle(id: string) {
    setSelectedIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  function applyBulkAction() {
    if (!selectedIds.length) { setFeedback({ type: "error", message: "請先選擇文章。" }); return; }
    if (!bulkAction) { setFeedback({ type: "error", message: "請選擇批量操作。" }); return; }
    if (archivedView && bulkAction === "delete") {
      setDeleteConfirmation("");
      setDeleteTarget({ ids: [...selectedIds], label: `选中的 ${selectedIds.length} 篇文章`, bulk: true });
      return;
    }
    if (bulkAction === "archive" && !window.confirm("確認將選中文章移入回收站？")) return;
    startTransition(async () => {
      try {
        const data = new FormData();
        selectedIds.forEach((id) => data.append("ids", id));
        data.set("action", bulkAction);
        const result = archivedView && bulkAction === "restore"
          ? await bulkRestoreBlogPosts(data)
          : await bulkUpdateBlogPosts(data);
        setFeedback({ type: result.ok ? "success" : "error", message: result.message });
        if (result.ok) { setSelectedIds([]); setBulkAction(""); router.refresh(); }
      } catch {
        setFeedback({ type: "error", message: "批量操作失败，请稍后再试。" });
      }
    });
  }

  function confirmPermanentDelete() {
    if (!deleteTarget || deleteConfirmation !== "DELETE") return;
    startTransition(async () => {
      try {
        const data = new FormData();
        data.set("confirmation", deleteConfirmation);
        deleteTarget.ids.forEach((id) => data.append("ids", id));
        if (deleteTarget.ids.length === 1) data.set("id", deleteTarget.ids[0]);
        const result = deleteTarget.bulk
          ? await bulkPermanentlyDeleteBlogPosts(data)
          : await permanentlyDeleteBlogPost(data);
        setFeedback({ type: result.ok ? "success" : "error", message: result.message });
        if (result.ok) {
          setSelectedIds([]);
          setBulkAction("");
          setDeleteTarget(null);
          setDeleteConfirmation("");
          router.refresh();
        }
      } catch {
        setFeedback({ type: "error", message: "永久删除失败，请稍后再试。" });
      }
    });
  }

  function runSingle(id: string, operation: "archive" | "restore") {
    if (operation === "archive" && !window.confirm("確認將這篇文章移入回收站？")) return;
    startTransition(async () => {
      try {
        const data = new FormData();
        data.set("id", id);
        const result = operation === "archive" ? await archiveBlogPost(data) : await restoreBlogPost(data);
        setFeedback({ type: result.ok ? "success" : "error", message: result.message });
        if (result.ok) { setSelectedIds((current) => current.filter((item) => item !== id)); router.refresh(); }
      } catch {
        setFeedback({ type: "error", message: "文章操作失败，请稍后再试。" });
      }
    });
  }

  function toggleStatus(id: string) {
    startTransition(async () => {
      try {
        const data = new FormData();
        data.set("id", id);
        const result = await toggleBlogPostStatus(data);
        setFeedback({ type: result.ok ? "success" : "error", message: result.message });
        if (result.ok) router.refresh();
      } catch {
        setFeedback({ type: "error", message: "文章状态更新失败，请稍后再试。" });
      }
    });
  }

  function Actions({ post }: { post: AdminBlogPostRow }) {
    if (archivedView) {
      return <div className="flex flex-wrap gap-2"><Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => runSingle(post.id, "restore")}>恢復為草稿</Button><form action={duplicateBlogPost}><input type="hidden" name="id" value={post.id} /><Button size="sm" variant="outline">複製</Button></form><Button type="button" size="sm" variant="destructive" disabled={pending} onClick={() => { setDeleteConfirmation(""); setDeleteTarget({ ids: [post.id], label: `「${post.title}」`, bulk: false }); }}>永久删除</Button></div>;
    }
    return <div className="flex flex-wrap gap-2"><Button asChild size="sm" variant="outline"><Link href={`/admin/blog/posts/${post.id}/edit`}>編輯</Link></Button>{post.status === "published" ? <Button asChild size="sm" variant="ghost"><Link href={`/blog/${post.slug}`} target="_blank">查看</Link></Button> : null}<Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => toggleStatus(post.id)}>{post.status === "published" ? "轉草稿" : "發布"}</Button><form action={duplicateBlogPost}><input type="hidden" name="id" value={post.id} /><Button size="sm" variant="outline" disabled={pending}>複製</Button></form><Button type="button" size="sm" variant="destructive" disabled={pending} onClick={() => runSingle(post.id, "archive")}>移入回收站</Button></div>;
  }

  if (!posts.length) return <><AdminToast type={feedback?.type} message={feedback?.message} /><p className="rounded-md border bg-muted/20 p-5 text-sm text-muted-foreground">{emptyMessage}</p></>;

  return <div className="space-y-4">
    <AdminToast type={feedback?.type} message={feedback?.message} />
    <div className="flex flex-col gap-3 rounded-md border bg-card p-4 sm:flex-row sm:items-center"><select value={bulkAction} onChange={(event) => setBulkAction(event.target.value)} className="h-10 rounded-md border bg-background px-3"><option value="">批量操作</option>{archivedView ? <><option value="restore">批量恢复为草稿</option><option value="delete">批量永久删除</option></> : <><option value="publish">批量發布</option><option value="draft">批量轉草稿</option><option value="archive">批量移入回收站</option></>}</select><Button type="button" variant="outline" disabled={pending} onClick={applyBulkAction}>應用</Button><span className="text-sm text-muted-foreground">已選擇 {selectedIds.length} 篇</span></div>
    <div className="hidden overflow-x-auto rounded-md border lg:block"><table className="w-full min-w-[1220px] text-left text-sm"><thead className="bg-muted/50"><tr><th className="px-3 py-2"><input type="checkbox" checked={allSelected} onChange={() => setSelectedIds(allSelected ? [] : posts.map((post) => post.id))} aria-label="全選文章" /></th><th className="px-3 py-2">標題</th><th className="px-3 py-2">狀態</th><th className="px-3 py-2">分類</th><th className="px-3 py-2">標籤</th><th className="px-3 py-2">語言</th><th className="px-3 py-2">SEO</th><th className="px-3 py-2">發布時間</th><th className="px-3 py-2">更新時間</th><th className="px-3 py-2">操作</th></tr></thead><tbody>{posts.map((post) => <tr key={post.id} className="border-t align-top"><td className="px-3 py-3"><input type="checkbox" checked={selectedIds.includes(post.id)} onChange={() => toggle(post.id)} aria-label={`選擇文章 ${post.title}`} /></td><td className="px-3 py-3 font-medium">{post.title}<p className="mt-1 font-mono text-xs font-normal text-muted-foreground">{post.slug}</p></td><td className="px-3 py-3"><span className={post.status === "published" ? "rounded-full bg-emerald-100 px-2 py-1 text-xs text-emerald-700" : post.status === "archived" ? "rounded-full bg-slate-200 px-2 py-1 text-xs text-slate-700" : "rounded-full bg-amber-100 px-2 py-1 text-xs text-amber-700"}>{post.statusLabel}</span></td><td className="px-3 py-3">{post.categoryName}</td><td className="px-3 py-3"><div className="flex max-w-48 flex-wrap gap-1">{post.tagNames.slice(0, 3).map((name) => <span key={name} className="rounded-full bg-muted px-2 py-1 text-xs">{name}</span>)}{post.tagNames.length > 3 ? <span className="rounded-full bg-muted px-2 py-1 text-xs">+{post.tagNames.length - 3}</span> : null}</div></td><td className="px-3 py-3 text-xs"><strong>{post.completedLocales.length}/6</strong><p className="mt-1 text-muted-foreground">{post.completedLocales.join(" · ") || "—"}</p></td><td className={post.seoComplete ? "px-3 py-3 text-emerald-700" : "px-3 py-3 text-amber-700"}>{post.seoStatus}</td><td className="px-3 py-3">{post.publishedAt}</td><td className="px-3 py-3">{post.updatedAt}</td><td className="px-3 py-3"><Actions post={post} /></td></tr>)}</tbody></table></div>

    <div className="grid gap-4 lg:hidden">{posts.map((post) => <article key={post.id} className="space-y-4 rounded-md border bg-card p-4"><div className="flex items-start gap-3"><input type="checkbox" checked={selectedIds.includes(post.id)} onChange={() => toggle(post.id)} aria-label={`選擇文章 ${post.title}`} className="mt-1" /><div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-2"><h2 className="font-semibold">{post.title}</h2><span className="shrink-0 rounded-full bg-muted px-2 py-1 text-xs">{post.statusLabel}</span></div><p className="mt-1 truncate font-mono text-xs text-muted-foreground">{post.slug}</p></div></div><dl className="grid grid-cols-2 gap-3 text-sm"><div><dt className="text-muted-foreground">分類</dt><dd>{post.categoryName}</dd></div><div><dt className="text-muted-foreground">語言</dt><dd>{post.completedLocales.length}/6</dd></div><div><dt className="text-muted-foreground">SEO</dt><dd className={post.seoComplete ? "text-emerald-700" : "text-amber-700"}>{post.seoStatus}</dd></div><div><dt className="text-muted-foreground">更新時間</dt><dd>{post.updatedAt}</dd></div></dl>{post.tagNames.length ? <div className="flex flex-wrap gap-1">{post.tagNames.slice(0, 3).map((name) => <span key={name} className="rounded-full bg-muted px-2 py-1 text-xs">{name}</span>)}</div> : null}<Actions post={post} /></article>)}</div>
    {deleteTarget ? <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/55 p-4" role="dialog" aria-modal="true" aria-labelledby="delete-blog-title" onMouseDown={(event) => { if (event.currentTarget === event.target && !pending) setDeleteTarget(null); }}><div className="w-full max-w-md space-y-5 rounded-xl border bg-card p-6 shadow-xl"><div><h2 id="delete-blog-title" className="text-xl font-semibold text-destructive">确认永久删除文章？</h2><p className="mt-2 text-sm text-muted-foreground">即将永久删除 {deleteTarget.label}。此操作不可恢复，将清理文章内容、多语言翻译和标签关联，但不会删除公共分类或标签。</p></div><label className="block space-y-2 text-sm"><span className="font-medium">请输入 DELETE 确认</span><input value={deleteConfirmation} onChange={(event) => setDeleteConfirmation(event.target.value)} autoFocus className="h-10 w-full rounded-md border bg-background px-3 font-mono" /></label><div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><Button type="button" variant="outline" disabled={pending} onClick={() => { setDeleteTarget(null); setDeleteConfirmation(""); }}>取消</Button><Button type="button" variant="destructive" disabled={pending || deleteConfirmation !== "DELETE"} onClick={confirmPermanentDelete}>{pending ? "删除中..." : "永久删除"}</Button></div></div></div> : null}
  </div>;
}
