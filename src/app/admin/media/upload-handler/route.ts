import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { addLibraryMediaAsset, type LibraryMediaKind } from "@/lib/admin/media-assets";
import { generateImageVariants } from "@/lib/media-image-variants";
import { saveMediaImageManifestEntry } from "@/lib/media-image-manifest";
import { saveUploadedFile } from "@/lib/uploads/file-storage";
import { getExtension, type UploadKind } from "@/lib/uploads/upload-security";

const imageExtensions = new Set(["jpg", "jpeg", "png", "webp", "gif", "svg"]);
const videoExtensions = new Set(["mp4", "webm", "mov"]);

function classify(fileName: string): { kind: LibraryMediaKind; uploadKind: UploadKind; directory: string } {
  const extension = getExtension(fileName);
  if (imageExtensions.has(extension)) return { kind: "image", uploadKind: "mediaLibraryImage", directory: "images" };
  if (videoExtensions.has(extension)) return { kind: "video", uploadKind: "mediaLibraryVideo", directory: "videos" };
  return { kind: "attachment", uploadKind: "mediaLibraryAttachment", directory: "attachments" };
}

function errorMessage(error: unknown) {
  const code = error instanceof Error ? error.message : "upload_failed";
  if (code === "file_too_large") return "文件超过允许大小：图片 10MB，视频或附件 100MB。";
  if (code === "unsupported_file_type") return "文件格式或 MIME 类型不受支持。";
  if (code === "invalid_file_content") return "文件内容与扩展名不匹配或包含不安全内容。";
  return "上传失败，请稍后再试。";
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || !["admin", "super_admin"].includes(session.user.role ?? "")) {
    return NextResponse.json({ ok: false, message: "无权上传媒体。" }, { status: 403 });
  }
  const formData = await request.formData();
  const file = formData.get("file");
  if (!(file instanceof File) || !file.name || file.size <= 0) return NextResponse.json({ ok: false, message: "请选择有效文件。" }, { status: 400 });

  try {
    const classification = classify(file.name);
    const saved = await saveUploadedFile(file, classification.uploadKind, `uploads/media/${classification.directory}`);
    let imageOptimization = null;
    if (classification.kind === "image") {
      try {
        imageOptimization = await generateImageVariants(saved.url);
        if (imageOptimization) await saveMediaImageManifestEntry(saved.url, imageOptimization);
      } catch (error) {
        console.warn("Media library image optimization failed; original remains available", error);
      }
    }
    const asset = { id: randomUUID(), kind: classification.kind, url: saved.url, fileName: saved.storedFileName, originalFileName: saved.originalFileName, displayName: saved.originalFileName, recommendedFileName: "", mimeType: saved.mimeType, size: saved.size, alt: "", title: "", caption: "", description: "", localizedSeo: {}, createdAt: new Date().toISOString(), imageOptimization };
    await addLibraryMediaAsset(asset);
    await writeAuditLog({ action: "upload_media_library_asset", entityType: "media", entityId: asset.id, entityLabel: asset.displayName, after: { kind: asset.kind, mimeType: asset.mimeType, size: asset.size } });
    return NextResponse.json({ ok: true, item: { id: asset.id, kind: asset.kind, name: asset.displayName, displayName: asset.displayName, fileName: asset.originalFileName, url: asset.url, alt: asset.alt, title: asset.title, caption: asset.caption, description: asset.description, contentType: asset.mimeType, size: asset.size } });
  } catch (error) {
    return NextResponse.json({ ok: false, message: errorMessage(error) }, { status: 400 });
  }
}
