import { servePublicUpload } from "@/lib/uploads/public-upload-response";

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  return servePublicUpload("variants", file, {
    root: "uploads/products/images",
    allowedKinds: ["variants"],
    allowedExtensions: ["webp"]
  });
}
