import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { addLibraryMediaAsset, type LibraryMediaAsset, type LibraryMediaKind } from "@/lib/admin/media-assets";
import { cleanupFailedMediaUpload, cleanupMediaUploadVariants } from "@/lib/admin/media-upload-cleanup";
import { checkSuperAdminAccess } from "@/lib/auth/guards";
import { generateImageVariants, type ImageOptimization } from "@/lib/media-image-variants";
import { removeMediaImageManifestEntry, saveMediaImageManifestEntry } from "@/lib/media-image-manifest";
import { saveUploadedFile, type SavedUploadFile } from "@/lib/uploads/file-storage";
import { classifyMediaUploadFileName } from "@/lib/uploads/media-upload-policy";
import type { UploadKind } from "@/lib/uploads/upload-security";

const classifications: Record<LibraryMediaKind, { uploadKind: UploadKind; directory: string }> = {
  image: { uploadKind: "mediaLibraryImage", directory: "images" },
  video: { uploadKind: "mediaLibraryVideo", directory: "videos" },
  attachment: { uploadKind: "mediaLibraryAttachment", directory: "attachments" }
};

function validationErrorMessage(error: unknown) {
  const code = error instanceof Error ? error.message : "upload_failed";
  if (code === "file_too_large") return "文件超过允许大小：图片最大 10 MB，视频或附件最大 100 MB。";
  if (code === "unsupported_file_type") return "文件格式或 MIME 类型不受支持。";
  if (code === "invalid_file_content") return "文件内容与扩展名不匹配或包含不安全内容。";
  if (code === "invalid_file_name") return "文件名无效。";
  return null;
}

function variantUrls(optimization: ImageOptimization | null) {
  return optimization ? Object.values(optimization.variants).flatMap((variant) => variant ? [variant.url] : []) : [];
}

function createAsset(saved: SavedUploadFile, kind: LibraryMediaKind, imageOptimization: ImageOptimization | null): LibraryMediaAsset {
  return {
    id: randomUUID(),
    kind,
    url: saved.url,
    fileName: saved.storedFileName,
    originalFileName: saved.originalFileName,
    displayName: saved.originalFileName,
    recommendedFileName: "",
    mimeType: saved.mimeType,
    size: saved.size,
    alt: "",
    title: "",
    caption: "",
    description: "",
    localizedSeo: {},
    createdAt: new Date().toISOString(),
    imageOptimization
  };
}

export async function POST(request: Request) {
  let access;
  try {
    access = await checkSuperAdminAccess();
  } catch (error) {
    console.warn("Media upload authorization check failed", error);
    return NextResponse.json({ ok: false, message: "暂时无法验证上传权限，请稍后重试。" }, { status: 503 });
  }
  if (!access.ok) return NextResponse.json({ ok: false, message: "无权上传媒体。" }, { status: 403 });

  let saved: SavedUploadFile | null = null;
  let imageOptimization: ImageOptimization | null = null;
  let manifestWritten = false;
  let registered = false;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File) || !file.name || file.size <= 0) {
      return NextResponse.json({ ok: false, message: "请选择有效文件。" }, { status: 400 });
    }
    const kind = classifyMediaUploadFileName(file.name);
    if (!kind) return NextResponse.json({ ok: false, message: "文件格式不受支持。" }, { status: 400 });
    const classification = classifications[kind];
    saved = await saveUploadedFile(file, classification.uploadKind, `uploads/media/${classification.directory}`);

    if (kind === "image") {
      try {
        imageOptimization = await generateImageVariants(saved.url);
        if (imageOptimization) {
          try {
            await saveMediaImageManifestEntry(saved.url, imageOptimization);
            manifestWritten = true;
          } catch (error) {
            console.warn("Media image manifest update failed; keeping original only", error);
            try {
              await removeMediaImageManifestEntry(saved.url);
            } catch (cleanupError) {
              console.warn("Media image manifest rollback failed", cleanupError);
            }
            await cleanupMediaUploadVariants(variantUrls(imageOptimization));
            imageOptimization = null;
          }
        }
      } catch (error) {
        console.warn("Media library image optimization failed; original remains available", error);
        imageOptimization = null;
      }
    }

    const asset = createAsset(saved, kind, imageOptimization);
    await addLibraryMediaAsset(asset);
    registered = true;

    try {
      await writeAuditLog({
        action: "upload_media_library_asset",
        entityType: "media",
        entityId: asset.id,
        entityLabel: asset.displayName,
        after: {
          kind: asset.kind,
          mimeType: asset.mimeType,
          size: asset.size,
          originalFileName: asset.originalFileName,
          publicUrl: asset.url,
          optimized: Boolean(asset.imageOptimization)
        }
      });
    } catch (error) {
      console.warn("Media upload audit log failed after successful registration", error);
    }

    try {
      revalidatePath("/admin/media");
      revalidatePath("/admin/media/seo-audit");
    } catch (error) {
      console.warn("Media upload cache revalidation failed after successful registration", error);
    }

    const routeKind = kind === "image" ? "images" : kind === "video" ? "videos" : "attachments";
    return NextResponse.json({
      ok: true,
      item: {
        id: asset.id,
        kind: asset.kind,
        displayName: asset.displayName,
        url: asset.url,
        size: asset.size,
        mimeType: asset.mimeType,
        detailUrl: `/admin/media/${routeKind}/${asset.id}`,
        optimizationStatus: asset.imageOptimization ? "optimized" : "original_only"
      }
    });
  } catch (error) {
    if (saved && !registered) {
      await cleanupFailedMediaUpload({
        originalUrl: saved.url,
        variantUrls: variantUrls(imageOptimization),
        manifestWritten
      });
    }
    const validationMessage = validationErrorMessage(error);
    if (validationMessage) return NextResponse.json({ ok: false, message: validationMessage }, { status: 400 });
    console.warn("Media file registration failed", {
      fileName: saved?.originalFileName,
      url: saved?.url,
      error: error instanceof Error ? error.message : "unknown"
    });
    return NextResponse.json({ ok: false, message: "媒体文件保存失败，请稍后重试。" }, { status: 500 });
  }
}
