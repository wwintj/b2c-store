"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";

type UploadResult = { name: string; ok: boolean; message: string; url?: string };

function uploadFile(file: File, onProgress: (progress: number) => void) {
  return new Promise<UploadResult>((resolve) => {
    const request = new XMLHttpRequest();
    const data = new FormData();
    data.set("file", file);
    request.upload.onprogress = (event) => event.lengthComputable && onProgress(Math.round(event.loaded / event.total * 100));
    request.onload = () => {
      try {
        const response = JSON.parse(request.responseText) as { ok?: boolean; message?: string; item?: { url?: string } };
        resolve({ name: file.name, ok: Boolean(response.ok), message: response.ok ? "上传成功" : response.message || "上传失败", url: response.item?.url });
      } catch {
        resolve({ name: file.name, ok: false, message: "上传失败" });
      }
    };
    request.onerror = () => resolve({ name: file.name, ok: false, message: "网络错误，请稍后重试" });
    request.open("POST", "/admin/media/upload-handler");
    request.send(data);
  });
}

export function MediaUploadForm() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [results, setResults] = useState<UploadResult[]>([]);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [toast, setToast] = useState<{ id: number; type: "success" | "error"; message: string } | null>(null);

  function choose(next: FileList | null) {
    if (next) setFiles(Array.from(next));
  }

  async function upload() {
    if (!files.length || uploading) return;
    setUploading(true);
    setResults([]);
    const nextResults: UploadResult[] = [];
    for (const file of files) {
      const result = await uploadFile(file, (value) => setProgress((current) => ({ ...current, [file.name]: value })));
      nextResults.push(result);
      setResults([...nextResults]);
    }
    const failed = nextResults.filter((item) => !item.ok).length;
    setUploading(false);
    setToast({ id: Date.now(), type: failed ? "error" : "success", message: failed ? `${nextResults.length - failed} 个成功，${failed} 个失败。` : `${nextResults.length} 个文件上传成功。` });
    if (!failed) {
      setFiles([]);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return <div className="space-y-5">
    {toast ? <AdminToast key={toast.id} type={toast.type} message={toast.message} /> : null}
    <div
      className={`rounded-xl border-2 border-dashed p-8 text-center transition ${dragging ? "border-primary bg-primary/5" : "bg-card"}`}
      onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => { event.preventDefault(); setDragging(false); choose(event.dataTransfer.files); }}
    >
      <p className="font-semibold">拖拽文件到这里上传</p>
      <p className="mt-2 text-sm text-muted-foreground">支持图片、视频和附件，也可以一次选择多个文件。</p>
      <Button type="button" variant="outline" className="mt-4" disabled={uploading} onClick={() => inputRef.current?.click()}>选择文件</Button>
      <input ref={inputRef} type="file" multiple className="sr-only" disabled={uploading} accept=".jpg,.jpeg,.png,.webp,.gif,.svg,.mp4,.webm,.mov,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip" onChange={(event) => choose(event.currentTarget.files)} />
    </div>

    {files.length ? <section className="space-y-3 rounded-md border bg-card p-4"><h2 className="font-semibold">待上传文件（{files.length}）</h2>{files.map((file) => <div key={`${file.name}-${file.size}`} className="space-y-1"><div className="flex justify-between gap-3 text-sm"><span className="min-w-0 truncate">{file.name}</span><span className="shrink-0 text-muted-foreground">{progress[file.name] ?? 0}%</span></div><div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary transition-all" style={{ width: `${progress[file.name] ?? 0}%` }} /></div></div>)}<Button type="button" disabled={uploading} onClick={upload}>{uploading ? "上传中..." : "开始上传"}</Button></section> : null}

    {results.length ? <section className="space-y-2 rounded-md border bg-card p-4"><h2 className="font-semibold">上传结果</h2>{results.map((result) => <div key={result.name} className={`rounded-md border px-3 py-2 text-sm ${result.ok ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-800"}`}><strong>{result.name}</strong>：{result.message}{result.url ? <code className="mt-1 block break-all text-xs">{result.url}</code> : null}</div>)}</section> : null}

    <div className="flex flex-wrap gap-3"><Button asChild variant="outline"><Link href="/admin/media">进入媒体库</Link></Button>{files.length ? <Button type="button" variant="ghost" disabled={uploading} onClick={() => { setFiles([]); setResults([]); setProgress({}); if (inputRef.current) inputRef.current.value = ""; }}>清除选择</Button> : null}</div>
  </div>;
}
