import path from "path";
import { randomUUID } from "crypto";
import { sanitizeOriginalFileName } from "@/lib/uploads/upload-security";

export type UploadFileMetadata = {
  originalFileName: string;
  storedFileName: string;
  mimeType: string;
  size: number;
};

export function getOriginalFileName(fileName: string) {
  return sanitizeOriginalFileName(fileName);
}

function safeStorageBaseName(fileName: string) {
  const parsed = path.parse(getOriginalFileName(fileName));
  const asciiBase = parsed.name
    .normalize("NFKD")
    .replace(/[^\x20-\x7E]/g, "")
    .replace(/[^a-zA-Z0-9._ -]/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);

  return asciiBase || "file";
}

export function createStoredFileName(fileName: string, extension: string) {
  return `${Date.now()}-${randomUUID()}-${safeStorageBaseName(fileName)}.${extension}`;
}

export function createUploadFileMetadata(file: File, storedFileName: string): UploadFileMetadata {
  return {
    originalFileName: getOriginalFileName(file.name),
    storedFileName,
    mimeType: file.type,
    size: file.size
  };
}
