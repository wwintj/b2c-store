export type FailedMediaUploadRecord = {
  originalUrl: string;
  variantUrls: string[];
  manifestWritten: boolean;
};

export type MediaUploadCleanupDependencies = {
  removeFile: (url: string) => Promise<void>;
  removeManifest: (url: string) => Promise<void>;
  warn: (message: string, error: unknown) => void;
};

export function isSafeMediaUploadUrl(url: string) {
  const cleanUrl = url.split(/[?#]/, 1)[0];
  return cleanUrl.startsWith("/uploads/media/") && !cleanUrl.split("/").includes("..");
}
export async function runMediaUploadCompensation(
  record: FailedMediaUploadRecord,
  dependencies: MediaUploadCleanupDependencies
) {
  for (const url of [record.originalUrl, ...record.variantUrls].filter(Boolean)) {
    try {
      await dependencies.removeFile(url);
    } catch (error) {
      dependencies.warn("Failed to remove orphaned media upload file", error);
    }
  }
  if (record.manifestWritten) {
    try {
      await dependencies.removeManifest(record.originalUrl);
    } catch (error) {
      dependencies.warn("Failed to remove orphaned media manifest entry", error);
    }
  }
}
