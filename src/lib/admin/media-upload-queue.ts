import {
  classifyMediaUploadFileName,
  getMediaUploadMaxSize,
  type MediaUploadKind
} from "@/lib/uploads/media-upload-policy";

export type MediaUploadQueueStatus = "queued" | "uploading" | "processing" | "success" | "error";

export type MediaUploadResult = {
  id: string;
  kind: MediaUploadKind;
  url: string;
  displayName: string;
  detailUrl: string;
  size: number;
  mimeType: string;
  optimizationStatus?: "optimized" | "original_only";
};

export type MediaUploadQueueItem = {
  id: string;
  fingerprint: string;
  file: File;
  kind: MediaUploadKind | "unknown";
  status: MediaUploadQueueStatus;
  progress: number;
  error?: string;
  retryable?: boolean;
  result?: MediaUploadResult;
};

export type MediaUploadResponse =
  | { ok: true; item: MediaUploadResult }
  | { ok: false; message: string };

function createQueueId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `media-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
export function mediaUploadFingerprint(file: Pick<File, "name" | "size" | "lastModified" | "type">) {
  return [file.name, file.size, file.lastModified, file.type].join("::");
}

export function validateMediaUploadFileClient(file: Pick<File, "name" | "size">) {
  if (!file.name.trim()) return "文件名不能为空。";
  if (file.size <= 0) return "文件为空。";
  const kind = classifyMediaUploadFileName(file.name);
  if (!kind) return "不支持的文件格式。";
  if (file.size > getMediaUploadMaxSize(kind)) {
    return kind === "image" ? "文件过大：图片最大 10 MB。" : `文件过大：${kind === "video" ? "视频" : "附件"}最大 100 MB。`;
  }
  return null;
}

export function createMediaUploadQueueItem(file: File, idFactory: () => string = createQueueId): MediaUploadQueueItem {
  const kind = classifyMediaUploadFileName(file.name) ?? "unknown";
  const error = validateMediaUploadFileClient(file);
  return {
    id: idFactory(),
    fingerprint: mediaUploadFingerprint(file),
    file,
    kind,
    status: error ? "error" : "queued",
    progress: 0,
    ...(error ? { error, retryable: false } : {})
  };
}

export function appendMediaUploadFiles(current: MediaUploadQueueItem[], files: Iterable<File>) {
  const fingerprints = new Set(current.map((item) => item.fingerprint));
  const additions: MediaUploadQueueItem[] = [];
  let duplicateCount = 0;
  let invalidCount = 0;
  for (const file of files) {
    const fingerprint = mediaUploadFingerprint(file);
    if (fingerprints.has(fingerprint)) {
      duplicateCount += 1;
      continue;
    }
    fingerprints.add(fingerprint);
    const item = createMediaUploadQueueItem(file);
    if (item.status === "error") invalidCount += 1;
    additions.push(item);
  }
  return { items: [...current, ...additions], addedCount: additions.length, duplicateCount, invalidCount };
}

export function updateMediaUploadQueueItem(
  items: MediaUploadQueueItem[],
  id: string,
  update: Partial<MediaUploadQueueItem>
) {
  return items.map((item) => item.id === id ? { ...item, ...update, id: item.id, file: item.file, fingerprint: item.fingerprint } : item);
}

export function removeMediaUploadQueueItem(items: MediaUploadQueueItem[], id: string) {
  const target = items.find((item) => item.id === id);
  if (!target || target.status === "uploading" || target.status === "processing") return items;
  return items.filter((item) => item.id !== id);
}

export function retryMediaUploadQueueItem(items: MediaUploadQueueItem[], id: string) {
  const target = items.find((item) => item.id === id);
  if (!target || target.status !== "error" || !target.retryable) return items;
  return updateMediaUploadQueueItem(items, id, { status: "queued", progress: 0, error: undefined, result: undefined });
}

export function retryFailedMediaUploads(items: MediaUploadQueueItem[]) {
  return items.map((item) => item.status === "error" && item.retryable
    ? { ...item, status: "queued" as const, progress: 0, error: undefined, result: undefined }
    : item);
}

export function summarizeMediaUploadQueue(items: MediaUploadQueueItem[]) {
  return {
    queued: items.filter((item) => item.status === "queued").length,
    uploading: items.filter((item) => item.status === "uploading").length,
    processing: items.filter((item) => item.status === "processing").length,
    success: items.filter((item) => item.status === "success").length,
    error: items.filter((item) => item.status === "error").length,
    retryableErrors: items.filter((item) => item.status === "error" && item.retryable).length,
    totalSize: items.reduce((sum, item) => sum + item.file.size, 0)
  };
}

export function formatMediaUploadFileSize(size: number) {
  if (!Number.isFinite(size) || size < 0) return "大小未知";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  if (size < 1024 * 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  return `${(size / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

export function parseMediaUploadResponse(status: number, responseText: string): MediaUploadResponse {
  let response: { ok?: boolean; message?: unknown; item?: Partial<MediaUploadResult> };
  try {
    response = JSON.parse(responseText) as typeof response;
  } catch {
    return { ok: false, message: "服务器响应无效，请稍后重试。" };
  }
  if (status === 401 || status === 403) return { ok: false, message: "登录已过期或没有上传权限。" };
  if (status < 200 || status >= 300 || !response.ok) {
    const message = typeof response.message === "string" ? response.message.trim().slice(0, 500) : "";
    return { ok: false, message: message || "上传失败，请稍后重试。" };
  }
  const item = response.item;
  if (!item || !item.id || !item.url || !item.displayName || !item.detailUrl || !item.kind || typeof item.size !== "number" || !item.mimeType) {
    return { ok: false, message: "服务器响应无效，请稍后重试。" };
  }
  return { ok: true, item: item as MediaUploadResult };
}
