"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import {
  archiveBlogPost,
  applyBlogSeoSafeDelete,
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

export function BlogPostsManager({ posts, archivedView, emptyMessage = "暂无博客文章。" }: { posts: AdminBlogPostRow[]; archivedView: boolean; emptyMessage?: string }) {
  const router = useRouter();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkAction, setBulkAction] = useState("");
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ ids: string[]; label: string; bulk: boolean } | null>(null);
  const [seoTarget, setSeoTarget] = useState<{ id: string; title: string; slug: string; intent: "draft" | "archive" } | null>(null);
  const [seoMode, setSeoMode] = useState<"redirect" | "gone" | "draft" | "noindex_archived" | "hard_delete">("redirect");
  const [seoTargetPath, setSeoTargetPath] = useState("");
  const [seoConfirmation, setSeoConfirmation] = useState("");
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
    if (!selectedIds.length) { setFeedback({ type: "error", message: "请先选择文章。" }); return; }
    if (!bulkAction) { setFeedback({ type: "error", message: "请选择批量操作。" }); return; }
    if (archivedView && bulkAction === "delete") {
      setDeleteConfirmation("");
      setDeleteTarget({ ids: [...selectedIds], label: `选中的 ${selectedIds.length} 篇文章`, bulk: true });
      return;
    }
    if (bulkAction === "archive" && !window.confirm("确认将选中文章移入回收站？")) return;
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
    if (operation === "archive" && !window.confirm("确认将这篇文章移入回收站？")) return;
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

  function openSeoSafeDialog(post: AdminBlogPostRow, intent: "draft" | "archive") {
    setSeoTarget({ id: post.id, title: post.title, slug: post.slug, intent });
    setSeoMode(intent === "draft" ? "draft" : "redirect");
    setSeoTargetPath("");
    setSeoConfirmation("");
  }

  function applySeoSafeAction() {
    if (!seoTarget) return;
    startTransition(async () => {
      try {
        const data = new FormData();
        data.set("id", seoTarget.id);
        data.set("seoMode", seoMode);
        data.set("targetPath", seoTargetPath);
        data.set("confirmation", seoConfirmation);
        const result = await applyBlogSeoSafeDelete(data);
        setFeedback({ type: result.ok ? "success" : "error", message: result.message });
        if (result.ok) {
          setSeoTarget(null);
          setSeoTargetPath("");
          setSeoConfirmation("");
          setSelectedIds((current) => current.filter((id) => id !== seoTarget.id));
          router.refresh();
        }
      } catch {
        setFeedback({ type: "error", message: "SEO 安全处理失败，请稍后再试。" });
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
      return <div className="flex flex-wrap gap-2"><Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => runSingle(post.id, "restore")}>恢复为草稿</Button><form action={duplicateBlogPost}><input type="hidden" name="id" value={post.id} /><Button size="sm" variant="outline">复制</Button></form><Button type="button" size="sm" variant="destructive" disabled={pending} onClick={() => { setDeleteConfirmation(""); setDeleteTarget({ ids: [post.id], label: `「${post.title}」`, bulk: false }); }}>永久删除</Button></div>;
    }
    return <div className="flex flex-wrap gap-2"><Button asChild size="sm" variant="outline"><Link href={`/admin/blog/posts/${post.id}/edit`}>编辑</Link></Button>{post.status === "published" || post.status === "noindex_archived" ? <Button asChild size="sm" variant="ghost"><Link href={`/blog/${post.slug}`} target="_blank">查看</Link></Button> : null}<Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => post.status === "published" ? openSeoSafeDialog(post, "draft") : toggleStatus(post.id)}>{post.status === "published" ? "SEO 转草稿" : "发布"}</Button><form action={duplicateBlogPost}><input type="hidden" name="id" value={post.id} /><Button size="sm" variant="outline" disabled={pending}>复制</Button></form><Button type="button" size="sm" variant="destructive" disabled={pending} onClick={() => post.status === "published" ? openSeoSafeDialog(post, "archive") : runSingle(post.id, "archive")}>SEO 处理</Button></div>;
  }

  if (!posts.length) return <><AdminToast type={feedback?.type} message={feedback?.message} /><p className="rounded-md border bg-muted/20 p-5 text-sm text-muted-foreground">{emptyMessage}</p></>;

  return <div className="space-y-4">
    <AdminToast type={feedback?.type} message={feedback?.message} />
    <div className="flex flex-col gap-3 rounded-md border bg-card p-4 sm:flex-row sm:items-center"><select value={bulkAction} onChange={(event) => setBulkAction(event.target.value)} className="h-10 rounded-md border bg-background px-3"><option value="">批量操作</option>{archivedView ? <><option value="restore">批量恢复为草稿</option><option value="delete">批量永久删除</option></> : <><option value="publish">批量发布</option><option value="draft">批量转草稿</option><option value="archive">批量移入回收站</option></>}</select><Button type="button" variant="outline" disabled={pending} onClick={applyBulkAction}>应用</Button><span className="text-sm text-muted-foreground">已选择 {selectedIds.length} 篇</span></div>
    <div className="hidden overflow-x-auto rounded-md border lg:block"><table className="w-full min-w-[1220px] text-left text-sm"><thead className="bg-muted/50"><tr><th className="px-3 py-2"><input type="checkbox" checked={allSelected} onChange={() => setSelectedIds(allSelected ? [] : posts.map((post) => post.id))} aria-label="全选文章" /></th><th className="px-3 py-2">标题</th><th className="px-3 py-2">状态</th><th className="px-3 py-2">分类</th><th className="px-3 py-2">标签</th><th className="px-3 py-2">语言</th><th className="px-3 py-2">SEO</th><th className="px-3 py-2">发布时间</th><th className="px-3 py-2">更新时间</th><th className="px-3 py-2">操作</th></tr></thead><tbody>{posts.map((post) => <tr key={post.id} className="border-t align-top"><td className="px-3 py-3"><input type="checkbox" checked={selectedIds.includes(post.id)} onChange={() => toggle(post.id)} aria-label={`选择文章 ${post.title}`} /></td><td className="px-3 py-3 font-medium">{post.title}<p className="mt-1 font-mono text-xs font-normal text-muted-foreground">{post.slug}</p></td><td className="px-3 py-3"><span className={post.status === "published" ? "rounded-full bg-emerald-100 px-2 py-1 text-xs text-emerald-700" : post.status === "archived" ? "rounded-full bg-slate-200 px-2 py-1 text-xs text-slate-700" : "rounded-full bg-amber-100 px-2 py-1 text-xs text-amber-700"}>{post.statusLabel}</span></td><td className="px-3 py-3">{post.categoryName}</td><td className="px-3 py-3"><div className="flex max-w-48 flex-wrap gap-1">{post.tagNames.slice(0, 3).map((name) => <span key={name} className="rounded-full bg-muted px-2 py-1 text-xs">{name}</span>)}{post.tagNames.length > 3 ? <span className="rounded-full bg-muted px-2 py-1 text-xs">+{post.tagNames.length - 3}</span> : null}</div></td><td className="px-3 py-3 text-xs"><strong>{post.completedLocales.length}/6</strong><p className="mt-1 text-muted-foreground">{post.completedLocales.join(" · ") || "—"}</p></td><td className={post.seoComplete ? "px-3 py-3 text-emerald-700" : "px-3 py-3 text-amber-700"}>{post.seoStatus}</td><td className="px-3 py-3">{post.publishedAt}</td><td className="px-3 py-3">{post.updatedAt}</td><td className="px-3 py-3"><Actions post={post} /></td></tr>)}</tbody></table></div>

    <div className="grid gap-4 lg:hidden">{posts.map((post) => <article key={post.id} className="space-y-4 rounded-md border bg-card p-4"><div className="flex items-start gap-3"><input type="checkbox" checked={selectedIds.includes(post.id)} onChange={() => toggle(post.id)} aria-label={`选择文章 ${post.title}`} className="mt-1" /><div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-2"><h2 className="font-semibold">{post.title}</h2><span className="shrink-0 rounded-full bg-muted px-2 py-1 text-xs">{post.statusLabel}</span></div><p className="mt-1 truncate font-mono text-xs text-muted-foreground">{post.slug}</p></div></div><dl className="grid grid-cols-2 gap-3 text-sm"><div><dt className="text-muted-foreground">分类</dt><dd>{post.categoryName}</dd></div><div><dt className="text-muted-foreground">语言</dt><dd>{post.completedLocales.length}/6</dd></div><div><dt className="text-muted-foreground">SEO</dt><dd className={post.seoComplete ? "text-emerald-700" : "text-amber-700"}>{post.seoStatus}</dd></div><div><dt className="text-muted-foreground">更新时间</dt><dd>{post.updatedAt}</dd></div></dl>{post.tagNames.length ? <div className="flex flex-wrap gap-1">{post.tagNames.slice(0, 3).map((name) => <span key={name} className="rounded-full bg-muted px-2 py-1 text-xs">{name}</span>)}</div> : null}<Actions post={post} /></article>)}</div>
    {deleteTarget ? <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/55 p-4" role="dialog" aria-modal="true" aria-labelledby="delete-blog-title" onMouseDown={(event) => { if (event.currentTarget === event.target && !pending) setDeleteTarget(null); }}><div className="w-full max-w-md space-y-5 rounded-xl border bg-card p-6 shadow-xl"><div><h2 id="delete-blog-title" className="text-xl font-semibold text-destructive">确认永久删除文章？</h2><p className="mt-2 text-sm text-muted-foreground">即将永久删除 {deleteTarget.label}。此操作不可恢复，将清理文章内容、多语言翻译和标签关联，但不会删除公共分类或标签。</p></div><label className="block space-y-2 text-sm"><span className="font-medium">请输入 DELETE 确认</span><input value={deleteConfirmation} onChange={(event) => setDeleteConfirmation(event.target.value)} autoFocus className="h-10 w-full rounded-md border bg-background px-3 font-mono" /></label><div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><Button type="button" variant="outline" disabled={pending} onClick={() => { setDeleteTarget(null); setDeleteConfirmation(""); }}>取消</Button><Button type="button" variant="destructive" disabled={pending || deleteConfirmation !== "DELETE"} onClick={confirmPermanentDelete}>{pending ? "删除中..." : "永久删除"}</Button></div></div></div> : null}
    {seoTarget ? <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/55 p-4" role="dialog" aria-modal="true" aria-labelledby="seo-safe-blog-title" onMouseDown={(event) => { if (event.currentTarget === event.target && !pending) setSeoTarget(null); }}><div className="max-h-[90vh] w-full max-w-2xl space-y-5 overflow-y-auto rounded-xl border bg-card p-6 shadow-xl"><div><h2 id="seo-safe-blog-title" className="text-xl font-semibold">SEO 安全删除文章</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">「{seoTarget.title}」可能已经被搜索引擎收录。直接删除可能产生死链或损失已有 SEO 价值。请选择旧 URL 的处理方式。</p><p className="mt-2 break-all rounded-md bg-muted/40 px-3 py-2 font-mono text-xs text-muted-foreground">旧 URL：/blog/{seoTarget.slug}</p></div><fieldset className="space-y-3 text-sm"><legend className="font-medium">处理方式</legend>{[
      { value: "redirect", label: "301 重定向到站内 URL", desc: "适合有新文章、分类页或相关页面可以替代旧内容。" },
      { value: "gone", label: "410 Gone", desc: "适合内容永久删除，且没有替代内容。" },
      { value: "noindex_archived", label: "Noindex 归档", desc: "页面仍可访问，但不进入 sitemap，并输出 noindex。" },
      { value: "draft", label: "转为草稿 / 取消发布", desc: "只是暂时隐藏；如果已收录，建议优先使用 301 / 410 / noindex。" },
      { value: "hard_delete", label: "硬删除（仅测试内容）", desc: "强风险操作，不会自动创建错误重定向。" }
    ].map((item) => <label key={item.value} className="flex gap-3 rounded-md border p-3 hover:bg-muted/40"><input type="radio" name="seoMode" value={item.value} checked={seoMode === item.value} onChange={() => setSeoMode(item.value as typeof seoMode)} className="mt-1" /><span><span className="block font-medium">{item.label}</span><span className="mt-1 block text-muted-foreground">{item.desc}</span></span></label>)}</fieldset>{seoMode === "redirect" ? <label className="block space-y-2 text-sm"><span className="font-medium">Target Path</span><input value={seoTargetPath} onChange={(event) => setSeoTargetPath(event.target.value)} placeholder="/blog/new-article 或 /blog/category/example" className="h-10 w-full rounded-md border bg-background px-3 font-mono" /><span className="text-xs text-muted-foreground">只允许站内路径，必须以 / 开头，不允许 http(s) 或 //。</span></label> : null}{seoMode === "hard_delete" ? <label className="block space-y-2 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-900"><span className="font-semibold">硬删除强警告：已发布文章硬删除后可能造成 404。请输入 DELETE 确认。</span><input value={seoConfirmation} onChange={(event) => setSeoConfirmation(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3 font-mono text-foreground" /></label> : null}<div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><Button type="button" variant="outline" disabled={pending} onClick={() => setSeoTarget(null)}>取消</Button><Button type="button" variant={seoMode === "hard_delete" ? "destructive" : "default"} disabled={pending || (seoMode === "redirect" && !seoTargetPath.trim()) || (seoMode === "hard_delete" && seoConfirmation !== "DELETE")} onClick={applySeoSafeAction}>{pending ? "处理中..." : "确认处理"}</Button></div></div></div> : null}
  </div>;
}
