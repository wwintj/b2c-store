import { readFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import {
  assertSafeUploadPath,
  contentTypeForExtension,
  getExtension,
  getUploadBaseDir,
  isAllowedStoredFileName
} from "@/lib/uploads/upload-security";

export type PublicUploadRouteOptions = {
  root: string;
  allowedKinds: readonly string[];
  allowedExtensions: readonly string[];
  cacheControl?: string;
  attachmentExtensions?: readonly string[];
};

function contentDisposition(fileName: string, asAttachment: boolean) {
  return `${asAttachment ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

function securityHeaders(fileName: string, extension: string, options: PublicUploadRouteOptions) {
  const attachment = options.attachmentExtensions?.includes(extension) ?? false;
  return {
    "Content-Type": contentTypeForExtension(extension),
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; img-src 'self' data:; media-src 'self'; style-src 'none'; script-src 'none'",
    "Cache-Control": options.cacheControl ?? "public, max-age=31536000, immutable",
    "Content-Disposition": contentDisposition(fileName, attachment)
  };
}

export async function servePublicUpload(kind: string, file: string, options: PublicUploadRouteOptions) {
  if (!options.allowedKinds.includes(kind) || !isAllowedStoredFileName(file, options.allowedExtensions)) {
    return new NextResponse("Not found", { status: 404 });
  }

  const extension = getExtension(file);
  const uploadBaseDir = path.resolve(getUploadBaseDir());
  const rootDir = path.resolve(uploadBaseDir, options.root);
  const targetPath = assertSafeUploadPath(rootDir, path.resolve(rootDir, kind, file));

  try {
    const body = await readFile(targetPath);
    return new NextResponse(body, {
      headers: securityHeaders(file, extension, options)
    });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}
