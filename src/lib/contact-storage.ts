import { unlink } from "fs/promises";
import path from "path";
import { saveUploadedFile } from "@/lib/uploads/file-storage";

function getUploadBaseDir() {
  return process.env.UPLOAD_BASE_DIR || "/var/lib/b2c-store";
}

function getContactUploadPath(url: string) {
  if (!url.startsWith("/uploads/contact/images/")) {
    return null;
  }

  const uploadBaseDir = path.resolve(getUploadBaseDir());
  const contactDir = path.resolve(uploadBaseDir, "uploads", "contact");
  const relativePath = url.replace(/^\/uploads\/contact\//, "");
  const targetPath = path.resolve(contactDir, relativePath);
  const resolvedRelativePath = path.relative(contactDir, targetPath);

  if (!resolvedRelativePath || resolvedRelativePath.startsWith("..") || path.isAbsolute(resolvedRelativePath)) {
    return null;
  }

  return targetPath;
}

export async function saveContactImage(file: File) {
  const metadata = await saveUploadedFile(file, "contactImage", path.join("uploads", "contact", "images"));

  return {
    url: metadata.url,
    fileName: metadata.originalFileName,
    originalFileName: metadata.originalFileName,
    storedFileName: metadata.storedFileName,
    mimeType: metadata.mimeType,
    size: metadata.size
  };
}

export async function deleteContactImage(url: string) {
  const targetPath = getContactUploadPath(url);
  if (!targetPath) {
    return;
  }

  try {
    await unlink(targetPath);
  } catch {
    // Missing files should not block settings updates.
  }
}
