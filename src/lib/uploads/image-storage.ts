import { mkdir, writeFile } from "fs/promises";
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
  return path.extname(fileName).slice(1).toLowerCase().replace(/[^a-z0-9]/g, "");
}

function getUploadBaseDir() {
  return process.env.UPLOAD_BASE_DIR || "/var/lib/b2c-store";
}

function assertAllowedImage(file: File, maxSize: number) {
  const extension = getExtension(file.name);
  if (!extension || forbiddenExtensions.has(extension)) {
    throw new Error("unsupported_file_type");
  }

  const expectedType = imageTypes.get(extension);
  if (!expectedType || (file.type && file.type !== expectedType)) {
    throw new Error("unsupported_file_type");
  }

  if (file.size > maxSize) {
    throw new Error("file_too_large");
  }

  return extension;
}

export async function savePublicImageUpload(file: File, relativeDir: string, maxSize = 10 * 1024 * 1024) {
  const extension = assertAllowedImage(file, maxSize);
  const bytes = Buffer.from(await file.arrayBuffer());

  if (extension === "svg") {
    const svgText = bytes.toString("utf8").toLowerCase();
    if (svgText.includes("<script") || svgText.includes("javascript:") || /\son[a-z]+\s*=/.test(svgText)) {
      throw new Error("unsupported_file_type");
    }
  }

  const targetDir = path.join(getUploadBaseDir(), relativeDir);
  const storedFileName = createStoredFileName(file.name, extension);
  const targetPath = path.join(targetDir, storedFileName);

  await mkdir(targetDir, { recursive: true });
  await writeFile(targetPath, bytes, { flag: "wx" });

  return {
    ...createUploadFileMetadata(file, storedFileName),
    url: `/${relativeDir.replace(/\\/g, "/")}/${storedFileName}`
  };
}
