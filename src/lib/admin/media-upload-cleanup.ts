import "server-only";

import { rm } from "fs/promises";
import path from "path";
import {
  isSafeMediaUploadUrl,
  runMediaUploadCompensation,
  type FailedMediaUploadRecord
} from "@/lib/admin/media-upload-compensation";
import { removeMediaImageManifestEntry } from "@/lib/media-image-manifest";
import { assertSafeUploadPath, getUploadBaseDir } from "@/lib/uploads/upload-security";

async function removeMediaUploadFile(url: string) {
  if (!isSafeMediaUploadUrl(url)) throw new Error("invalid_media_cleanup_path");
  const cleanUrl = url.split(/[?#]/, 1)[0];
  const uploadBaseDir = path.resolve(getUploadBaseDir());
  const mediaRoot = path.resolve(uploadBaseDir, "uploads", "media");
  const target = assertSafeUploadPath(mediaRoot, path.resolve(uploadBaseDir, cleanUrl.replace(/^\/+/, "")));
  await rm(target, { force: true });
}

export async function cleanupFailedMediaUpload(record: FailedMediaUploadRecord) {
  await runMediaUploadCompensation(record, {
    removeFile: removeMediaUploadFile,
    removeManifest: removeMediaImageManifestEntry,
    warn: (message, error) => console.warn(message, error)
  });
}

export async function cleanupMediaUploadVariants(urls: string[]) {
  await runMediaUploadCompensation(
    { originalUrl: "", variantUrls: urls, manifestWritten: false },
    {
      removeFile: async (url) => {
        if (url) await removeMediaUploadFile(url);
      },
      removeManifest: async () => undefined,
      warn: (message, error) => console.warn(message, error)
    }
  );
}
