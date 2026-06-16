import { mkdir, unlink, writeFile } from "fs/promises";
import path from "path";
import { createStoredFileName, createUploadFileMetadata } from "@/lib/uploads/file-names";

const imageTypes = new Map([
  ["jpg", "image/jpeg"],
  ["jpeg", "image/jpeg"],
  ["png", "image/png"],
  ["webp", "image/webp"],
  ["svg", "image/svg+xml"]
]);

const forbiddenExtensions = new Set(["php", "js", "sh", "exe", "bat", "py", "sql"]);

function getExtension(fileName: string) {
  const extension = path.extname(fileName).slice(1).toLowerCase();
  return extension.replace(/[^a-z0-9]/g, "");
}

function getUploadBaseDir() {
  return process.env.UPLOAD_BASE_DIR || "/var/lib/b2c-store";
}

function assertAllowedImage(file: File) {
  const extension = getExtension(file.name);
  if (!extension || forbiddenExtensions.has(extension)) {
    throw new Error("unsupported_file_type");
  }

  const expectedType = imageTypes.get(extension);
  if (!expectedType || (file.type && file.type !== expectedType)) {
    throw new Error("unsupported_file_type");
  }

  if (file.size > 10 * 1024 * 1024) {
    throw new Error("file_too_large");
  }

  return extension;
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
  const extension = assertAllowedImage(file);
  const uploadBaseDir = getUploadBaseDir();
  const relativeDir = path.join("uploads", "contact", "images");
  const targetDir = path.join(uploadBaseDir, relativeDir);
  const safeName = createStoredFileName(file.name, extension);
  const targetPath = path.join(targetDir, safeName);
  const bytes = Buffer.from(await file.arrayBuffer());

  if (extension === "svg") {
    const svgText = bytes.toString("utf8").toLowerCase();
    if (
      svgText.includes("<script") ||
      svgText.includes("javascript:") ||
      /\son[a-z]+\s*=/.test(svgText)
    ) {
      throw new Error("unsupported_file_type");
    }
  }

  await mkdir(targetDir, { recursive: true });
  await writeFile(targetPath, bytes);

  const metadata = createUploadFileMetadata(file, safeName);

  return {
    url: `/${relativeDir.replace(/\\/g, "/")}/${safeName}`,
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
