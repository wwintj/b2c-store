export const MEDIA_IMAGE_MAX_SIZE = 10 * 1024 * 1024;
export const MEDIA_VIDEO_MAX_SIZE = 100 * 1024 * 1024;
export const MEDIA_ATTACHMENT_MAX_SIZE = 100 * 1024 * 1024;

export const MEDIA_IMAGE_EXTENSIONS = ["jpg", "jpeg", "png", "webp", "gif", "svg"] as const;
export const MEDIA_VIDEO_EXTENSIONS = ["mp4", "webm", "mov"] as const;
export const MEDIA_ATTACHMENT_EXTENSIONS = ["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "csv", "zip"] as const;

export type MediaUploadKind = "image" | "video" | "attachment";

export function mediaUploadExtension(fileName: string) {
  const cleanName = fileName.replace(/\\/g, "/").split("/").pop()?.trim() ?? "";
  const lastDot = cleanName.lastIndexOf(".");
  return lastDot > 0 ? cleanName.slice(lastDot + 1).toLowerCase().replace(/[^a-z0-9]/g, "") : "";
}
export function classifyMediaUploadFileName(fileName: string): MediaUploadKind | null {
  const extension = mediaUploadExtension(fileName);
  if ((MEDIA_IMAGE_EXTENSIONS as readonly string[]).includes(extension)) return "image";
  if ((MEDIA_VIDEO_EXTENSIONS as readonly string[]).includes(extension)) return "video";
  if ((MEDIA_ATTACHMENT_EXTENSIONS as readonly string[]).includes(extension)) return "attachment";
  return null;
}

export function getMediaUploadMaxSize(kind: MediaUploadKind) {
  if (kind === "image") return MEDIA_IMAGE_MAX_SIZE;
  if (kind === "video") return MEDIA_VIDEO_MAX_SIZE;
  return MEDIA_ATTACHMENT_MAX_SIZE;
}

export function getMediaUploadAccept() {
  return [...MEDIA_IMAGE_EXTENSIONS, ...MEDIA_VIDEO_EXTENSIONS, ...MEDIA_ATTACHMENT_EXTENSIONS]
    .map((extension) => `.${extension}`)
    .join(",");
}

export function mediaUploadKindLabel(kind: MediaUploadKind | "unknown") {
  if (kind === "image") return "图片";
  if (kind === "video") return "视频";
  if (kind === "attachment") return "附件";
  return "未知类型";
}
