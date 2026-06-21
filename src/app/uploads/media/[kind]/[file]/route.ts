import { servePublicUpload } from "@/lib/uploads/public-upload-response";

const extensions = ["jpg", "jpeg", "png", "webp", "gif", "svg", "mp4", "webm", "mov", "pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "csv", "zip"];

export async function GET(_request: Request, { params }: { params: Promise<{ kind: string; file: string }> }) {
  const { kind, file } = await params;
  return servePublicUpload(kind, file, {
    root: "uploads/media",
    allowedKinds: ["images", "videos", "attachments"],
    allowedExtensions: extensions,
    attachmentExtensions: ["doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "csv", "zip"]
  });
}
