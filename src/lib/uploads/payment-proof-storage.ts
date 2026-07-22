import { unlink } from "fs/promises";
import path from "path";
import { saveUploadedFile } from "@/lib/uploads/file-storage";
import { assertSafeUploadPath, getUploadBaseDir } from "@/lib/uploads/upload-security";

const PAYMENT_PROOF_DIR = "uploads/payment-proofs/images";
const PAYMENT_PROOF_URL_PREFIX = `/${PAYMENT_PROOF_DIR}/`;

export function savePaymentProofImage(file: File) {
  return saveUploadedFile(file, "paymentProof", PAYMENT_PROOF_DIR);
}

export async function deletePaymentProofImage(url: string) {
  if (!url.startsWith(PAYMENT_PROOF_URL_PREFIX)) return false;

  const storedFileName = url.slice(PAYMENT_PROOF_URL_PREFIX.length);
  if (!storedFileName || storedFileName !== path.basename(storedFileName)) return false;

  const uploadBaseDir = path.resolve(getUploadBaseDir());
  const proofDir = assertSafeUploadPath(
    uploadBaseDir,
    path.resolve(uploadBaseDir, PAYMENT_PROOF_DIR)
  );
  const targetPath = assertSafeUploadPath(proofDir, path.resolve(proofDir, storedFileName));

  try {
    await unlink(targetPath);
    return true;
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") {
      return true;
    }
    console.warn("Failed to clean up an uncommitted payment proof upload", {
      storedFileName
    });
    return false;
  }
}
