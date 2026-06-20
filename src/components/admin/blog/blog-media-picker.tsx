"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { searchBlogMediaImages } from "@/lib/admin/blog-media-actions";

type BlogMediaImage = Awaited<ReturnType<typeof searchBlogMediaImages>>[number];

export function BlogMediaPicker({ open, onClose, onSelect }: { open: boolean; onClose: () => void; onSelect: (image: BlogMediaImage) => void }) {
  const [query, setQuery] = useState("");
  const [images, setImages] = useState<BlogMediaImage[]>([]);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function loadImages(search = "") {
    setError("");
    startTransition(async () => {
      try {
        setImages(await searchBlogMediaImages(search));
      } catch {
        setImages([]);
        setError("媒体库加载失败，请稍后再试。");
      }
    });
  }

  useEffect(() => {
    if (open) loadImages();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open, onClose]);

  if (!open) return null;

  return <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/55 p-3 sm:p-6" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-labelledby="blog-media-picker-title" className="flex max-h-[85vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border bg-background shadow-2xl">
      <header className="flex items-start justify-between gap-3 border-b px-4 py-3 sm:items-center sm:px-5"><div className="min-w-0"><h2 id="blog-media-picker-title" className="break-words text-lg font-semibold">从媒体库选择图片</h2><p className="text-xs text-muted-foreground">仅显示现有公开图片，不会上传或修改媒体。</p></div><button type="button" onClick={onClose} aria-label="关闭" className="h-9 w-9 shrink-0 rounded-md border text-lg hover:bg-muted">×</button></header>
      <form className="flex flex-col gap-2 border-b p-3 sm:flex-row sm:p-4" onSubmit={(event) => { event.preventDefault(); loadImages(query); }}><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索文件名、ALT、标题或商品名称" className="h-10 min-w-0 flex-1 rounded-md border bg-background px-3 text-sm" /><Button type="submit" disabled={pending} className="w-full sm:w-auto">{pending ? "搜索中..." : "搜索"}</Button></form>
      <div className="min-h-48 flex-1 overflow-y-auto p-4">
        {error ? <p className="rounded-md border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{error}</p> : pending && !images.length ? <p className="p-6 text-center text-sm text-muted-foreground">正在加载图片...</p> : !images.length ? <p className="p-6 text-center text-sm text-muted-foreground">媒体库中没有匹配的图片。</p> : <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">{images.map((image) => <button key={image.id} type="button" onClick={() => onSelect(image)} className="group overflow-hidden rounded-md border bg-card text-start transition hover:border-primary hover:shadow-sm"><div className="aspect-square overflow-hidden bg-muted/40"><img src={image.url} alt={image.alt || image.displayName || "image"} className="h-full w-full object-contain transition-transform group-hover:scale-105" loading="lazy" /></div><div className="space-y-1 p-2"><p className="line-clamp-2 break-words text-xs font-medium">{image.displayName || image.fileName}</p>{image.alt || image.title ? <p className="line-clamp-1 text-[11px] text-muted-foreground">{image.alt || image.title}</p> : null}</div></button>)}</div>}
      </div>
      <footer className="flex justify-end border-t p-3"><Button type="button" variant="outline" onClick={onClose}>取消</Button></footer>
    </section>
  </div>;
}
