"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { CopyMediaSnippetButton } from "@/components/admin/copy-media-snippet-button";
import { Button } from "@/components/ui/button";
import {
  appendMediaUploadFiles,
  formatMediaUploadFileSize,
  parseMediaUploadResponse,
  removeMediaUploadQueueItem,
  retryFailedMediaUploads,
  retryMediaUploadQueueItem,
  summarizeMediaUploadQueue,
  updateMediaUploadQueueItem,
  type MediaUploadQueueItem,
  type MediaUploadResponse
} from "@/lib/admin/media-upload-queue";
import { getMediaUploadAccept, mediaUploadKindLabel } from "@/lib/uploads/media-upload-policy";

const uploadTimeoutMs = 10 * 60 * 1000;

function uploadFile(
  item: MediaUploadQueueItem,
  onProgress: (progress: number, processing: boolean) => void
) {
  return new Promise<MediaUploadResponse>((resolve) => {
    const request = new XMLHttpRequest();
    const data = new FormData();
    data.set("file", item.file);
    request.timeout = uploadTimeoutMs;
    request.upload.onprogress = (event) => {
      if (!event.lengthComputable) return;
      const progress = Math.min(100, Math.round(event.loaded / event.total * 100));
      onProgress(progress, progress >= 100);
    };
    request.upload.onload = () => onProgress(100, true);
    request.onload = () => resolve(parseMediaUploadResponse(request.status, request.responseText));
    request.onerror = () => resolve({ ok: false, message: "网络连接失败，请稍后重试。" });
    request.ontimeout = () => resolve({ ok: false, message: "上传处理超时，请重试。" });
    try {
      request.open("POST", "/admin/media/upload-handler");
      request.send(data);
    } catch {
      resolve({ ok: false, message: "无法启动上传，请重新选择文件后重试。" });
    }
  });
}

function statusText(item: MediaUploadQueueItem) {
  if (item.status === "uploading") return `正在上传 · ${item.progress}%`;
  if (item.status === "processing") return "服务器处理中";
  if (item.status === "success") return "上传成功";
  if (item.status === "error") return item.retryable ? "上传失败，可重试" : "文件无法上传";
  return "等待上传";
}

export function MediaUploadForm() {
  const inputRef = useRef<HTMLInputElement>(null);
  const queueRef = useRef<MediaUploadQueueItem[]>([]);
  const uploadingRef = useRef(false);
  const [queue, setQueue] = useState<MediaUploadQueueItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [toast, setToast] = useState<{ id: number; type: "success" | "error"; message: string } | null>(null);

  function commit(next: MediaUploadQueueItem[]) {
    queueRef.current = next;
    setQueue(next);
  }

  function updateQueue(update: (current: MediaUploadQueueItem[]) => MediaUploadQueueItem[]) {
    commit(update(queueRef.current));
  }

  function showToast(type: "success" | "error", message: string) {
    setToast({ id: Date.now(), type, message });
  }

  function choose(files: FileList | File[] | null) {
    if (!files || files.length === 0 || uploadingRef.current) return;
    const result = appendMediaUploadFiles(queueRef.current, Array.from(files));
    commit(result.items);
    if (inputRef.current) inputRef.current.value = "";
    const details = [
      result.addedCount ? `已添加 ${result.addedCount} 个文件` : "没有添加新文件",
      result.duplicateCount ? `跳过 ${result.duplicateCount} 个重复文件` : "",
      result.invalidCount ? `${result.invalidCount} 个文件未通过预校验` : ""
    ].filter(Boolean).join("，");
    showToast(result.invalidCount ? "error" : "success", `${details}。`);
  }

  async function uploadItems(items: MediaUploadQueueItem[], mode: "batch" | "retry") {
    if (!items.length || uploadingRef.current) return;
    uploadingRef.current = true;
    setUploading(true);
    let successCount = 0;
    let failedCount = 0;

    for (const item of items) {
      const current = queueRef.current.find((candidate) => candidate.id === item.id);
      if (!current || current.status !== "queued") continue;
      updateQueue((values) => updateMediaUploadQueueItem(values, item.id, { status: "uploading", progress: 0, error: undefined }));
      const response = await uploadFile(item, (progress, processing) => {
        updateQueue((values) => updateMediaUploadQueueItem(values, item.id, {
          status: processing ? "processing" : "uploading",
          progress
        }));
      });
      if (response.ok) {
        successCount += 1;
        updateQueue((values) => updateMediaUploadQueueItem(values, item.id, {
          status: "success",
          progress: 100,
          result: response.item,
          error: undefined,
          retryable: false
        }));
      } else {
        failedCount += 1;
        updateQueue((values) => updateMediaUploadQueueItem(values, item.id, {
          status: "error",
          progress: 0,
          error: response.message,
          retryable: true
        }));
      }
    }

    uploadingRef.current = false;
    setUploading(false);
    if (failedCount) {
      showToast("error", `${successCount} 个成功，${failedCount} 个失败。可重试失败文件。`);
    } else {
      showToast("success", mode === "retry" ? `${successCount} 个文件重试成功。` : `${successCount} 个文件上传成功。`);
    }
  }

  function startUpload() {
    void uploadItems(queueRef.current.filter((item) => item.status === "queued"), "batch");
  }

  function retryOne(id: string) {
    if (uploadingRef.current) return;
    const next = retryMediaUploadQueueItem(queueRef.current, id);
    commit(next);
    const item = next.find((candidate) => candidate.id === id && candidate.status === "queued");
    if (item) void uploadItems([item], "retry");
  }

  function retryAll() {
    if (uploadingRef.current) return;
    const next = retryFailedMediaUploads(queueRef.current);
    commit(next);
    void uploadItems(next.filter((item) => item.status === "queued"), "retry");
  }

  const summary = summarizeMediaUploadQueue(queue);
  const pendingItems = queue.filter((item) => item.status === "queued" || item.status === "uploading" || item.status === "processing");
  const resultItems = queue.filter((item) => item.status === "success" || item.status === "error");
  const pendingSize = pendingItems.reduce((sum, item) => sum + item.file.size, 0);

  return (
    <div className="space-y-5">
      {toast ? <AdminToast key={toast.id} type={toast.type} message={toast.message} /> : null}
      <div
        className={`rounded-xl border-2 border-dashed p-6 text-center transition sm:p-10 ${dragging ? "border-primary bg-primary/5" : "bg-card"}`}
        onDragOver={(event) => { event.preventDefault(); if (!uploading) setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => { event.preventDefault(); setDragging(false); choose(event.dataTransfer.files); }}
      >
        <p className="font-semibold">拖拽文件到这里</p>
        <p className="mt-2 text-sm text-muted-foreground">图片最大 10 MB · 视频和附件最大 100 MB</p>
        <label htmlFor="media-upload-input" className="mt-4 inline-flex">
          <span className="inline-flex h-10 cursor-pointer items-center justify-center rounded-md border bg-background px-4 text-sm font-medium hover:bg-accent">选择文件</span>
        </label>
        <input
          id="media-upload-input"
          ref={inputRef}
          type="file"
          multiple
          className="sr-only"
          disabled={uploading}
          accept={getMediaUploadAccept()}
          onChange={(event) => choose(event.currentTarget.files)}
        />
      </div>

      {pendingItems.length ? (
        <section className="space-y-3 rounded-md border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">待上传文件 {pendingItems.length} 个 · 合计 {formatMediaUploadFileSize(pendingSize)}</h2>
            <span className="text-xs text-muted-foreground">串行上传，逐个完成服务器处理</span>
          </div>
          {pendingItems.map((item) => (
            <article key={item.id} className="space-y-2 rounded-md border p-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium" title={item.file.name}>{item.file.name}</p>
                  <p className="text-xs text-muted-foreground">{mediaUploadKindLabel(item.kind)} · {formatMediaUploadFileSize(item.file.size)}</p>
                  <p className="mt-1 text-xs font-medium">{statusText(item)}</p>
                </div>
                <Button type="button" size="sm" variant="ghost" disabled={uploading || item.status !== "queued"} onClick={() => updateQueue((values) => removeMediaUploadQueueItem(values, item.id))}>移除</Button>
              </div>
              <div
                className="h-2 overflow-hidden rounded-full bg-muted"
                role="progressbar"
                aria-label={`${item.file.name} 上传进度`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={item.progress}
              >
                <div className="h-full bg-primary transition-all" style={{ width: `${item.progress}%` }} />
              </div>
            </article>
          ))}
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={uploading || summary.queued === 0} onClick={startUpload}>{uploading ? "上传处理中..." : "开始上传"}</Button>
            <Button type="button" variant="outline" disabled={uploading} onClick={() => { commit([]); if (inputRef.current) inputRef.current.value = ""; }}>清空队列</Button>
          </div>
        </section>
      ) : null}

      {resultItems.length ? (
        <section className="space-y-3 rounded-md border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">上传结果</h2>
            {summary.retryableErrors ? <Button type="button" size="sm" variant="outline" disabled={uploading} onClick={retryAll}>重试全部失败文件</Button> : null}
          </div>
          {resultItems.map((item) => (
            <article key={item.id} className={`min-w-0 rounded-md border p-3 text-sm ${item.status === "success" ? "border-emerald-200 bg-emerald-50/60" : "border-red-200 bg-red-50/60"}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium" title={item.file.name}>{item.file.name}</p>
                  <p className="mt-1 text-xs">{statusText(item)} · {mediaUploadKindLabel(item.kind)} · {formatMediaUploadFileSize(item.file.size)}</p>
                  {item.error ? <p className="mt-2 break-words text-xs text-red-800">{item.error}</p> : null}
                  {item.result ? <code className="mt-2 block break-all text-xs text-muted-foreground">{item.result.url}</code> : null}
                  {item.result?.kind === "image" ? <p className="mt-1 text-xs text-muted-foreground">{item.result.optimizationStatus === "optimized" ? "优化图已生成" : "原图已保存，暂未生成优化图"}</p> : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  {item.result ? <Button asChild size="sm" variant="outline"><Link href={item.result.detailUrl}>查看详情</Link></Button> : null}
                  {item.result ? <CopyMediaSnippetButton text={item.result.url} label="复制 URL" size="sm" /> : null}
                  {item.status === "error" && item.retryable ? <Button type="button" size="sm" variant="outline" disabled={uploading} onClick={() => retryOne(item.id)}>重试</Button> : null}
                  <Button type="button" size="sm" variant="ghost" disabled={uploading} onClick={() => updateQueue((values) => removeMediaUploadQueueItem(values, item.id))}>{item.status === "success" ? "移除结果" : "移除"}</Button>
                </div>
              </div>
            </article>
          ))}
          <p className="text-xs text-muted-foreground">清空或移除只会清理当前页面中的显示，不会删除已经上传成功的媒体。</p>
          {!pendingItems.length ? <Button type="button" variant="ghost" disabled={uploading} onClick={() => { commit([]); if (inputRef.current) inputRef.current.value = ""; }}>清空队列</Button> : null}
        </section>
      ) : null}
    </div>
  );
}
