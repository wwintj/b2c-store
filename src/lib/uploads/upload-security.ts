import path from "path";
import {
  MEDIA_ATTACHMENT_EXTENSIONS,
  MEDIA_ATTACHMENT_MAX_SIZE,
  MEDIA_IMAGE_EXTENSIONS,
  MEDIA_IMAGE_MAX_SIZE,
  MEDIA_VIDEO_EXTENSIONS,
  MEDIA_VIDEO_MAX_SIZE
} from "@/lib/uploads/media-upload-policy";

export type UploadVisibility = "public" | "private";

export type UploadKind =
  | "productImage"
  | "productVideo"
  | "productAttachment"
  | "blogImage"
  | "paymentQr"
  | "paymentProof"
  | "contactImage"
  | "mediaLibrary"
  | "mediaLibraryImage"
  | "mediaLibraryVideo"
  | "mediaLibraryAttachment"
  | "digitalFile";

export type UploadPolicy = {
  kind: UploadKind;
  visibility: UploadVisibility;
  allowedExtensions: readonly string[];
  allowedMimeTypes: readonly string[];
  maxSize: number;
};

export type ValidatedUploadFile = {
  originalFileName: string;
  extension: string;
  mimeType: string;
  size: number;
  bytes: Buffer;
  policy: UploadPolicy;
};

const dangerousExtensions = new Set([
  "php",
  "phtml",
  "phar",
  "asp",
  "aspx",
  "jsp",
  "cgi",
  "pl",
  "py",
  "rb",
  "sh",
  "bash",
  "zsh",
  "fish",
  "exe",
  "dll",
  "so",
  "dylib",
  "bat",
  "cmd",
  "com",
  "scr",
  "msi",
  "ps1",
  "vbs",
  "js",
  "mjs",
  "cjs",
  "jsx",
  "ts",
  "tsx",
  "html",
  "htm",
  "xhtml",
  "xml",
  "env",
  "pem",
  "key",
  "crt",
  "cer",
  "sql",
  "sqlite",
  "db",
  "jar",
  "war"
]);

const imageMimeTypes = ["image/jpeg", "image/png", "image/webp"] as const;
const imageExtensions = ["jpg", "jpeg", "png", "webp"] as const;

const policies: Record<UploadKind, UploadPolicy> = {
  productImage: {
    kind: "productImage",
    visibility: "public",
    allowedExtensions: imageExtensions,
    allowedMimeTypes: imageMimeTypes,
    maxSize: 10 * 1024 * 1024
  },
  productVideo: {
    kind: "productVideo",
    visibility: "public",
    allowedExtensions: ["mp4", "webm", "mov"],
    allowedMimeTypes: ["video/mp4", "video/webm", "video/quicktime"],
    maxSize: 100 * 1024 * 1024
  },
  productAttachment: {
    kind: "productAttachment",
    visibility: "public",
    allowedExtensions: ["pdf", "doc", "docx", "xls", "xlsx", "zip"],
    allowedMimeTypes: [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/zip",
      "application/x-zip-compressed"
    ],
    maxSize: 50 * 1024 * 1024
  },
  blogImage: {
    kind: "blogImage",
    visibility: "public",
    allowedExtensions: imageExtensions,
    allowedMimeTypes: imageMimeTypes,
    maxSize: 10 * 1024 * 1024
  },
  paymentQr: {
    kind: "paymentQr",
    visibility: "public",
    allowedExtensions: imageExtensions,
    allowedMimeTypes: imageMimeTypes,
    maxSize: 5 * 1024 * 1024
  },
  paymentProof: {
    kind: "paymentProof",
    visibility: "public",
    allowedExtensions: ["jpg", "jpeg", "png", "webp", "pdf"],
    allowedMimeTypes: ["image/jpeg", "image/png", "image/webp", "application/pdf"],
    maxSize: 10 * 1024 * 1024
  },
  contactImage: {
    kind: "contactImage",
    visibility: "public",
    allowedExtensions: imageExtensions,
    allowedMimeTypes: imageMimeTypes,
    maxSize: 10 * 1024 * 1024
  },
  mediaLibrary: {
    kind: "mediaLibrary",
    visibility: "public",
    allowedExtensions: [
      "jpg",
      "jpeg",
      "png",
      "webp",
      "pdf",
      "mp4",
      "webm",
      "mov",
      "doc",
      "docx",
      "xls",
      "xlsx",
      "csv",
      "txt",
      "zip"
    ],
    allowedMimeTypes: [
      ...imageMimeTypes,
      "application/pdf",
      "video/mp4",
      "video/webm",
      "video/quicktime",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "text/csv",
      "text/plain",
      "application/zip",
      "application/x-zip-compressed"
    ],
    maxSize: 100 * 1024 * 1024
  },
  mediaLibraryImage: {
    kind: "mediaLibraryImage",
    visibility: "public",
    allowedExtensions: MEDIA_IMAGE_EXTENSIONS,
    allowedMimeTypes: [...imageMimeTypes, "image/gif", "image/svg+xml"],
    maxSize: MEDIA_IMAGE_MAX_SIZE
  },
  mediaLibraryVideo: {
    kind: "mediaLibraryVideo",
    visibility: "public",
    allowedExtensions: MEDIA_VIDEO_EXTENSIONS,
    allowedMimeTypes: ["video/mp4", "video/webm", "video/quicktime"],
    maxSize: MEDIA_VIDEO_MAX_SIZE
  },
  mediaLibraryAttachment: {
    kind: "mediaLibraryAttachment",
    visibility: "public",
    allowedExtensions: MEDIA_ATTACHMENT_EXTENSIONS,
    allowedMimeTypes: [
      "application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.ms-excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/vnd.ms-powerpoint", "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "text/plain", "text/csv", "application/zip", "application/x-zip-compressed"
    ],
    maxSize: MEDIA_ATTACHMENT_MAX_SIZE
  },
  digitalFile: {
    kind: "digitalFile",
    visibility: "private",
    allowedExtensions: ["pdf", "zip", "txt", "doc", "docx", "xls", "xlsx", "csv"],
    allowedMimeTypes: [
      "application/pdf",
      "application/zip",
      "application/x-zip-compressed",
      "text/plain",
      "text/csv",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    ],
    maxSize: 100 * 1024 * 1024
  }
};

const extensionMimeTypes: Record<string, readonly string[]> = {
  jpg: ["image/jpeg"],
  jpeg: ["image/jpeg"],
  png: ["image/png"],
  webp: ["image/webp"],
  gif: ["image/gif"],
  svg: ["image/svg+xml"],
  pdf: ["application/pdf"],
  mp4: ["video/mp4"],
  webm: ["video/webm"],
  mov: ["video/quicktime"],
  doc: ["application/msword", "application/octet-stream"],
  docx: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/zip", "application/x-zip-compressed"],
  xls: ["application/vnd.ms-excel", "application/octet-stream"],
  xlsx: ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/zip", "application/x-zip-compressed"],
  ppt: ["application/vnd.ms-powerpoint", "application/octet-stream"],
  pptx: ["application/vnd.openxmlformats-officedocument.presentationml.presentation", "application/zip", "application/x-zip-compressed"],
  csv: ["text/csv", "text/plain", "application/vnd.ms-excel"],
  txt: ["text/plain"],
  zip: ["application/zip", "application/x-zip-compressed"]
};

export function getUploadPolicy(kind: UploadKind) {
  return policies[kind];
}

export function getUploadBaseDir() {
  return process.env.UPLOAD_BASE_DIR || "/var/lib/b2c-store";
}

export function sanitizeOriginalFileName(fileName: string) {
  const baseName = fileName
    .replace(/\\/g, "/")
    .split("/")
    .pop()
    ?.replace(/[\u0000-\u001F\u007F]/g, "")
    .trim();

  return (baseName || "upload").slice(0, 180);
}

export function getExtension(fileName: string) {
  const extension = path.extname(sanitizeOriginalFileName(fileName)).slice(1).toLowerCase();
  return extension.replace(/[^a-z0-9]/g, "");
}

function hasMagicBytes(extension: string, bytes: Buffer) {
  if (extension === "jpg" || extension === "jpeg") {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }

  if (extension === "png") {
    return bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }

  if (extension === "webp") {
    return bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP";
  }

  if (extension === "gif") {
    const signature = bytes.subarray(0, 6).toString("ascii");
    return signature === "GIF87a" || signature === "GIF89a";
  }

  if (extension === "svg") {
    const source = bytes.toString("utf8").trim();
    return /^(?:<\?xml[^>]*>\s*)?<svg[\s>]/i.test(source)
      && !/<(?:script|iframe|object|embed|foreignObject)\b/i.test(source)
      && !/\son[a-z]+\s*=/i.test(source)
      && !/(?:javascript:|data:text\/html|<!DOCTYPE|<!ENTITY)/i.test(source);
  }

  if (extension === "pdf") {
    return bytes.subarray(0, 5).toString("ascii") === "%PDF-";
  }

  if (extension === "zip" || extension === "docx" || extension === "xlsx" || extension === "pptx") {
    return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b;
  }

  if (extension === "mp4" || extension === "mov") {
    return bytes.subarray(4, 8).toString("ascii") === "ftyp";
  }

  if (extension === "webm") {
    return bytes.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
  }

  if (extension === "doc" || extension === "xls" || extension === "ppt") {
    return bytes.subarray(0, 4).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0]));
  }

  return true;
}

function isAllowedMimeForExtension(extension: string, mimeType: string, policy: UploadPolicy) {
  if (!mimeType) {
    return true;
  }

  if (!policy.allowedMimeTypes.includes(mimeType)) {
    return false;
  }

  return (extensionMimeTypes[extension] ?? []).includes(mimeType);
}

export async function validateUploadedFile(file: File, kind: UploadKind): Promise<ValidatedUploadFile> {
  const policy = getUploadPolicy(kind);
  const originalFileName = sanitizeOriginalFileName(file.name);
  const extension = getExtension(originalFileName);
  const mimeType = file.type.trim().toLowerCase();

  if (!originalFileName || originalFileName === "upload" || !extension) {
    throw new Error("invalid_file_name");
  }

  if (dangerousExtensions.has(extension) || !policy.allowedExtensions.includes(extension)) {
    throw new Error("unsupported_file_type");
  }

  if (!isAllowedMimeForExtension(extension, mimeType, policy)) {
    throw new Error("unsupported_file_type");
  }

  if (file.size <= 0) {
    throw new Error("invalid_file_content");
  }

  if (file.size > policy.maxSize) {
    throw new Error("file_too_large");
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  if (!hasMagicBytes(extension, bytes)) {
    throw new Error("invalid_file_content");
  }

  return {
    originalFileName,
    extension,
    mimeType: mimeType || (extensionMimeTypes[extension]?.[0] ?? "application/octet-stream"),
    size: file.size,
    bytes,
    policy
  };
}

export function assertSafeUploadPath(baseDir: string, targetPath: string) {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(targetPath);
  const relativePath = path.relative(resolvedBase, resolvedTarget);

  if (!relativePath || relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
    throw new Error("invalid_file_path");
  }

  return resolvedTarget;
}

export function isAllowedStoredFileName(fileName: string, allowedExtensions: readonly string[]) {
  if (fileName !== path.basename(fileName) || fileName.includes("..")) {
    return false;
  }

  const extension = getExtension(fileName);
  return Boolean(extension) && allowedExtensions.includes(extension) && !dangerousExtensions.has(extension);
}

export function contentTypeForExtension(extension: string) {
  return extensionMimeTypes[extension]?.[0] ?? "application/octet-stream";
}
