import { saveUploadedFile } from "@/lib/uploads/file-storage";
import type { UploadKind } from "@/lib/uploads/upload-security";

export async function savePublicImageUpload(
  file: File,
  relativeDir: string,
  kind: UploadKind = "paymentQr"
) {
  return saveUploadedFile(file, kind, relativeDir);
}
