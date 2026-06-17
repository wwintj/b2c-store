import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { createStoredFileName } from "@/lib/uploads/file-names";
import {
  assertSafeUploadPath,
  getUploadBaseDir,
  type UploadKind,
  validateUploadedFile
} from "@/lib/uploads/upload-security";

export type SavedUploadFile = {
  originalFileName: string;
  storedFileName: string;
  mimeType: string;
  size: number;
  extension: string;
  visibility: "public" | "private";
  url: string;
};

export async function saveUploadedFile(file: File, kind: UploadKind, relativeDir: string): Promise<SavedUploadFile> {
  const validated = await validateUploadedFile(file, kind);
  const uploadBaseDir = path.resolve(getUploadBaseDir());
  const normalizedRelativeDir = relativeDir.replace(/\\/g, "/").replace(/^\/+/, "");
  const targetDir = assertSafeUploadPath(uploadBaseDir, path.resolve(uploadBaseDir, normalizedRelativeDir));
  const storedFileName = createStoredFileName(validated.originalFileName, validated.extension);
  const targetPath = assertSafeUploadPath(targetDir, path.resolve(targetDir, storedFileName));

  await mkdir(targetDir, { recursive: true });
  await writeFile(targetPath, validated.bytes, { flag: "wx" });

  return {
    originalFileName: validated.originalFileName,
    storedFileName,
    mimeType: validated.mimeType,
    size: validated.size,
    extension: validated.extension,
    visibility: validated.policy.visibility,
    url: `/${normalizedRelativeDir}/${storedFileName}`
  };
}
