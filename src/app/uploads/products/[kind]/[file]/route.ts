import { servePublicUpload } from "@/lib/uploads/public-upload-response";

const allowedExtensions = [
  "jpg",
  "jpeg",
  "png",
  "webp",
  "mp4",
  "webm",
  "mov",
  "pdf",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "zip"
] as const;

export async function GET(
  _request: Request,
  {
    params
  }: {
    params: Promise<{ kind: string; file: string }>;
  }
) {
  const { kind, file } = await params;
  return servePublicUpload(kind, file, {
    root: "uploads/products",
    allowedKinds: ["images", "videos", "attachments"],
    allowedExtensions,
    attachmentExtensions: ["pdf", "doc", "docx", "xls", "xlsx", "zip"]
  });
}
