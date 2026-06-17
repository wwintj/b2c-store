import { servePublicUpload } from "@/lib/uploads/public-upload-response";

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
    root: "uploads/payment-proofs",
    allowedKinds: ["images"],
    allowedExtensions: ["jpg", "jpeg", "png", "webp", "pdf"],
    attachmentExtensions: ["pdf"],
    cacheControl: "private, max-age=3600"
  });
}
