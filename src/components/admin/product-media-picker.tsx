/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useRef, useState } from "react";
import { FileText, Film, Search, X } from "lucide-react";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import { searchProductMedia } from "@/lib/admin/media-actions";

type MediaKind = "image" | "video" | "attachment";
type MediaChoice = Awaited<ReturnType<typeof searchProductMedia>>[number];

const labels: Record<MediaKind, { select: string; upload: string; clear: string; current: string; accept: string }> = {
  image: { select: "从媒体库选择图片", upload: "上传新图片", clear: "清除图片", current: "当前图片", accept: ".jpg,.jpeg,.png,.webp,.gif,.svg" },
  video: { select: "从媒体库选择视频", upload: "上传新视频", clear: "清除视频", current: "当前视频", accept: ".mp4,.webm,.mov" },
  attachment: { select: "从媒体库选择附件", upload: "上传新附件", clear: "清除附件", current: "当前附件", accept: ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip" }
};

function formatSize(size: number | null) {
  if (!size) return "";
  return size >= 1024 * 1024 ? `${(size / 1024 / 1024).toFixed(1)} MB` : `${Math.ceil(size / 1024)} KB`;
}

export function ProductMediaPicker({ kind, value, onChange }: { kind: MediaKind; value: MediaChoice | null; onChange: (value: MediaChoice | null) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<MediaChoice[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [toast, setToast] = useState<{ id: number; type: "success" | "error"; message: string } | null>(null);
  const copy = labels[kind];

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    const timeout = window.setTimeout(() => {
      searchProductMedia(kind, query).then((result) => active && setItems(result)).catch(() => active && setItems([])).finally(() => active && setLoading(false));
    }, 200);
    return () => { active = false; window.clearTimeout(timeout); };
  }, [kind, open, query]);

  function upload(file: File | undefined) {
    if (!file || uploading) return;
    const data = new FormData();
    data.set("file", file);
    const request = new XMLHttpRequest();
    setUploading(true);
    setProgress(0);
    request.upload.onprogress = (event) => event.lengthComputable && setProgress(Math.round(event.loaded / event.total * 100));
    request.onload = () => {
      setUploading(false);
      try {
        const response = JSON.parse(request.responseText) as { ok?: boolean; message?: string; item?: MediaChoice };
        if (response.ok && response.item && response.item.kind === kind) {
          onChange(response.item);
          setOpen(false);
          setToast({ id: Date.now(), type: "success", message: "上传成功并已选中。" });
        } else setToast({ id: Date.now(), type: "error", message: response.message || "上传失败。" });
      } catch { setToast({ id: Date.now(), type: "error", message: "上传失败。" }); }
    };
    request.onerror = () => { setUploading(false); setToast({ id: Date.now(), type: "error", message: "上传失败，请稍后再试。" }); };
    request.open("POST", "/admin/media/upload-handler");
    request.send(data);
  }

  return <div className="space-y-3">
    {toast ? <AdminToast key={toast.id} type={toast.type} message={toast.message} /> : null}
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>{copy.select}</Button>
      <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => fileRef.current?.click()}>{uploading ? `上传中 ${progress}%` : copy.upload}</Button>
      {value ? <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)}>{copy.clear}</Button> : null}
      <input ref={fileRef} type="file" accept={copy.accept} className="sr-only" onChange={(event) => { upload(event.currentTarget.files?.[0]); event.currentTarget.value = ""; }} />
    </div>
    {value ? <div className="flex min-w-0 items-center gap-3 rounded-md border bg-muted/20 p-3">
      {kind === "image" ? <img src={value.url} alt={value.alt || value.displayName} className="h-20 w-20 shrink-0 rounded-md border bg-background object-contain" /> : kind === "video" ? <Film className="h-10 w-10 shrink-0 text-muted-foreground" /> : <FileText className="h-10 w-10 shrink-0 text-muted-foreground" />}
      <div className="min-w-0 text-sm"><strong>{copy.current}：{value.displayName || value.fileName}</strong><code className="mt-1 block break-all text-xs text-muted-foreground">{value.url}</code>{value.contentType || value.size ? <p className="mt-1 text-xs text-muted-foreground">{value.contentType} {formatSize(value.size)}</p> : null}{kind === "image" && (value.alt || value.title || value.caption || value.description) ? <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">ALT: {value.alt || "—"} · Title: {value.title || "—"} · Caption: {value.caption || "—"} · Description: {value.description || "—"}</p> : null}</div>
    </div> : null}
    {open ? <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/55 p-3" onMouseDown={(event) => event.currentTarget === event.target && setOpen(false)}><section role="dialog" aria-modal="true" aria-labelledby={`product-${kind}-picker-title`} className="flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border bg-background shadow-2xl"><header className="flex items-center justify-between gap-3 border-b p-4"><div><h2 id={`product-${kind}-picker-title`} className="font-semibold">{copy.select}</h2><p className="text-xs text-muted-foreground">仅显示匹配类型的公开媒体。</p></div><Button type="button" variant="ghost" size="icon" aria-label="关闭" onClick={() => setOpen(false)}><X className="h-5 w-5" /></Button></header><div className="border-b p-4"><label className="flex items-center gap-2 rounded-md border px-3"><Search className="h-4 w-4 text-muted-foreground" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索文件名、标题或 ALT" className="h-10 min-w-0 flex-1 bg-transparent outline-none" /></label></div><div className="min-h-0 flex-1 overflow-y-auto p-4">{loading ? <p className="text-sm text-muted-foreground">加载中...</p> : !items.length ? <p className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">没有找到媒体</p> : <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{items.map((item) => <button key={`${item.kind}-${item.id}`} type="button" onClick={() => { onChange(item); setOpen(false); }} className="min-w-0 overflow-hidden rounded-md border bg-card text-start hover:border-primary hover:shadow-sm"><div className="flex aspect-square items-center justify-center overflow-hidden bg-muted/30">{kind === "image" ? <img src={item.url} alt={item.alt || item.displayName} className="h-full w-full object-contain" loading="lazy" /> : kind === "video" ? <Film className="h-10 w-10 text-muted-foreground" /> : <FileText className="h-10 w-10 text-muted-foreground" />}</div><div className="p-2"><p className="line-clamp-2 break-words text-xs font-medium">{item.displayName || item.fileName}</p><p className="mt-1 truncate text-[11px] text-muted-foreground">{formatSize(item.size)}</p></div></button>)}</div>}</div><footer className="border-t p-4 text-end"><Button type="button" variant="outline" onClick={() => setOpen(false)}>取消</Button></footer></section></div> : null}
  </div>;
}

export type { MediaChoice };
