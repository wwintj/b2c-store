"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { searchHeaderBrandingImages } from "@/lib/settings/site-settings-actions";

type BrandingImage = Awaited<ReturnType<typeof searchHeaderBrandingImages>>[number];

export function HeaderBrandingMediaPicker({
  open,
  onClose,
  onSelect,
  title = "从媒体库选择品牌图片",
  description = "选择现有公开图片，不会修改媒体文件。"
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (image: BrandingImage) => void;
  title?: string;
  description?: string;
}) {
  const [query, setQuery] = useState("");
  const [images, setImages] = useState<BrandingImage[]>([]);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function loadImages(search = "") {
    setError("");
    startTransition(async () => {
      try {
        setImages(await searchHeaderBrandingImages(search));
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
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open, onClose]);

  if (!open) return null;

  return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 p-3 sm:p-6" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-labelledby="header-branding-media-title" className="flex max-h-[85vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border bg-background shadow-2xl">
      <header className="flex items-start justify-between gap-3 border-b px-4 py-3 sm:items-center sm:px-5"><div><h2 id="header-branding-media-title" className="text-lg font-semibold">{title}</h2><p className="text-xs text-muted-foreground">{description}</p></div><button type="button" onClick={onClose} aria-label="关闭" className="h-9 w-9 shrink-0 rounded-md border text-lg hover:bg-muted">×</button></header>
      <div className="flex flex-col gap-2 border-b p-3 sm:flex-row sm:p-4"><input value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); loadImages(query); } }} placeholder="搜索文件名、ALT 或标题" className="h-10 min-w-0 flex-1 rounded-md border bg-background px-3 text-sm" /><Button type="button" disabled={pending} onClick={() => loadImages(query)} className="w-full sm:w-auto">{pending ? "搜索中..." : "搜索"}</Button></div>
      <div className="min-h-48 flex-1 overflow-y-auto p-4">
        {error ? <p className="rounded-md border border-destructive/30 p-4 text-sm text-destructive">{error}</p> : pending && !images.length ? <p className="p-6 text-center text-sm text-muted-foreground">正在加载图片...</p> : !images.length ? <p className="p-6 text-center text-sm text-muted-foreground">媒体库中没有匹配图片。</p> : <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">{images.map((image) => <button key={image.id} type="button" onClick={() => onSelect(image)} className="overflow-hidden rounded-md border bg-card text-start hover:border-primary"><div className="aspect-square overflow-hidden bg-muted/40"><img src={image.url} alt={image.alt || image.displayName || "Brand image"} className="h-full w-full object-contain" loading="lazy" /></div><p className="line-clamp-2 break-words p-2 text-xs font-medium">{image.displayName || image.fileName}</p></button>)}</div>}
      </div>
      <footer className="flex justify-end border-t p-3"><Button type="button" variant="outline" onClick={onClose}>取消</Button></footer>
    </section>
  </div>;
}
