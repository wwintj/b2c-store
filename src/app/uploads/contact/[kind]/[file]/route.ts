import { readFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";

const contentTypes = new Map([
  ["jpg", "image/jpeg"],
  ["jpeg", "image/jpeg"],
  ["png", "image/png"],
  ["webp", "image/webp"],
  ["svg", "image/svg+xml"]
]);

function safeUploadPath(kind: string, file: string) {
  if (!["images"].includes(kind)) {
    return null;
  }

  if (file !== path.basename(file) || file.includes("..")) {
    return null;
  }

  const extension = path.extname(file).slice(1).toLowerCase();
  if (!contentTypes.has(extension)) {
    return null;
  }

  const uploadBaseDir = path.resolve(process.env.UPLOAD_BASE_DIR || "/var/lib/b2c-store");
  const contactDir = path.resolve(uploadBaseDir, "uploads", "contact");
  const targetPath = path.resolve(contactDir, kind, file);
  const relativePath = path.relative(contactDir, targetPath);

  if (!relativePath || relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
    return null;
  }

  return {
    extension,
    targetPath
  };
}

export async function GET(
  _request: Request,
  {
    params
  }: {
    params: Promise<{ kind: string; file: string }>;
  }
) {
  const { kind, file } = await params;
  const target = safeUploadPath(kind, file);

  if (!target) {
    return new NextResponse("Not found", { status: 404 });
  }

  try {
    const body = await readFile(target.targetPath);
    return new NextResponse(body, {
      headers: {
        "Content-Type": contentTypes.get(target.extension) ?? "application/octet-stream",
        "Cache-Control": "public, max-age=31536000, immutable"
      }
    });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}
