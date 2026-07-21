import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  addMediaAssetToCollection,
  removeMediaAssetFromCollection,
  runMediaAssetMutationWithRetry,
  updateMediaAssetInCollection
} from "../src/lib/admin/media-asset-mutation";
import {
  appendMediaUploadFiles,
  createMediaUploadQueueItem,
  mediaUploadFingerprint,
  parseMediaUploadResponse,
  removeMediaUploadQueueItem,
  retryFailedMediaUploads,
  retryMediaUploadQueueItem,
  summarizeMediaUploadQueue,
  updateMediaUploadQueueItem,
  validateMediaUploadFileClient,
  type MediaUploadQueueItem
} from "../src/lib/admin/media-upload-queue";
import {
  isSafeMediaUploadUrl,
  runMediaUploadCompensation
} from "../src/lib/admin/media-upload-compensation";
import {
  MEDIA_ATTACHMENT_EXTENSIONS,
  MEDIA_ATTACHMENT_MAX_SIZE,
  MEDIA_IMAGE_EXTENSIONS,
  MEDIA_IMAGE_MAX_SIZE,
  MEDIA_VIDEO_EXTENSIONS,
  MEDIA_VIDEO_MAX_SIZE,
  classifyMediaUploadFileName,
  getMediaUploadAccept
} from "../src/lib/uploads/media-upload-policy";
import {
  assertSafeUploadPath,
  getUploadPolicy,
  validateUploadedFile
} from "../src/lib/uploads/upload-security";

function file(name: string, options: { size?: number; type?: string; lastModified?: number; bytes?: Uint8Array } = {}) {
  const bytes = options.bytes ?? new Uint8Array(Math.max(1, options.size ?? 1));
  const content = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const result = new File([content], name, {
    type: options.type ?? "application/octet-stream",
    lastModified: options.lastModified ?? 1
  });
  if (options.size !== undefined && options.size !== result.size) {
    Object.defineProperty(result, "size", { value: options.size });
  }
  return result;
}

async function expectUploadError(candidate: File, kind: Parameters<typeof validateUploadedFile>[1], code: string) {
  await assert.rejects(() => validateUploadedFile(candidate, kind), (error: unknown) => {
    return error instanceof Error && error.message === code;
  });
}

function queueItem(name: string, id: string) {
  return createMediaUploadQueueItem(file(name, { type: "image/jpeg", bytes: new Uint8Array([0xff, 0xd8, 0xff]) }), () => id);
}

async function run() {
  assert.deepEqual(MEDIA_IMAGE_EXTENSIONS, ["jpg", "jpeg", "png", "webp", "gif", "svg"]);
  assert.deepEqual(MEDIA_VIDEO_EXTENSIONS, ["mp4", "webm", "mov"]);
  assert.deepEqual(MEDIA_ATTACHMENT_EXTENSIONS, ["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "csv", "zip"]);
  assert.equal(MEDIA_IMAGE_MAX_SIZE, 10 * 1024 * 1024);
  assert.equal(MEDIA_VIDEO_MAX_SIZE, 100 * 1024 * 1024);
  assert.equal(MEDIA_ATTACHMENT_MAX_SIZE, 100 * 1024 * 1024);
  assert.deepEqual(getUploadPolicy("mediaLibraryImage").allowedExtensions, MEDIA_IMAGE_EXTENSIONS);
  assert.deepEqual(getUploadPolicy("mediaLibraryVideo").allowedExtensions, MEDIA_VIDEO_EXTENSIONS);
  assert.deepEqual(getUploadPolicy("mediaLibraryAttachment").allowedExtensions, MEDIA_ATTACHMENT_EXTENSIONS);
  assert.equal(getUploadPolicy("mediaLibraryImage").maxSize, MEDIA_IMAGE_MAX_SIZE);
  assert.equal(getUploadPolicy("mediaLibraryVideo").maxSize, MEDIA_VIDEO_MAX_SIZE);
  assert.equal(getUploadPolicy("mediaLibraryAttachment").maxSize, MEDIA_ATTACHMENT_MAX_SIZE);
  for (const extension of [...MEDIA_IMAGE_EXTENSIONS, ...MEDIA_VIDEO_EXTENSIONS, ...MEDIA_ATTACHMENT_EXTENSIONS]) {
    assert.match(getMediaUploadAccept(), new RegExp(`(?:^|,)\\.${extension}(?:,|$)`));
  }
  assert.equal(classifyMediaUploadFileName("IMAGE.JPEG"), "image");
  assert.equal(classifyMediaUploadFileName("clip.mov"), "video");
  assert.equal(classifyMediaUploadFileName("report.pptx"), "attachment");
  assert.equal(classifyMediaUploadFileName("payload.php"), null);

  const fingerprintBase = file("same.jpg", { size: 3, type: "image/jpeg", lastModified: 10 });
  assert.equal(mediaUploadFingerprint(fingerprintBase), mediaUploadFingerprint(file("same.jpg", { size: 3, type: "image/jpeg", lastModified: 10 })));
  assert.notEqual(mediaUploadFingerprint(fingerprintBase), mediaUploadFingerprint(file("same.jpg", { size: 4, type: "image/jpeg", lastModified: 10 })));
  assert.notEqual(mediaUploadFingerprint(fingerprintBase), mediaUploadFingerprint(file("same.jpg", { size: 3, type: "image/jpeg", lastModified: 11 })));
  assert.notEqual(mediaUploadFingerprint(fingerprintBase), mediaUploadFingerprint(file("other.jpg", { size: 3, type: "image/jpeg", lastModified: 10 })));
  assert.notEqual(createMediaUploadQueueItem(fingerprintBase).id, createMediaUploadQueueItem(fingerprintBase).id, "same-name files need independent client IDs");

  const first = appendMediaUploadFiles([], [file("a.jpg"), file("b.mp4"), file("c.pdf")]);
  const secondFiles = [file("d.csv"), file("e.svg", { type: "image/svg+xml" })];
  const second = appendMediaUploadFiles(first.items, secondFiles);
  assert.equal(first.items.length, 3);
  assert.equal(second.items.length, 5, "later selections must append rather than replace");
  const duplicate = appendMediaUploadFiles(second.items, [secondFiles[0]]);
  assert.equal(duplicate.items.length, 5);
  assert.equal(duplicate.duplicateCount, 1);

  assert.equal(validateMediaUploadFileClient(file("empty.jpg", { size: 0 })), "文件为空。");
  assert.equal(validateMediaUploadFileClient(file("large.jpg", { size: MEDIA_IMAGE_MAX_SIZE + 1 })), "文件过大：图片最大 10 MB。");
  assert.equal(validateMediaUploadFileClient(file("large.mp4", { size: MEDIA_VIDEO_MAX_SIZE + 1 })), "文件过大：视频最大 100 MB。");
  assert.equal(validateMediaUploadFileClient(file("large.pdf", { size: MEDIA_ATTACHMENT_MAX_SIZE + 1 })), "文件过大：附件最大 100 MB。");
  assert.equal(validateMediaUploadFileClient(file("unsafe.exe")), "不支持的文件格式。");
  assert.equal(validateMediaUploadFileClient(file("valid.jpg")), null);
  assert.equal(validateMediaUploadFileClient(file("valid.webm")), null);
  assert.equal(validateMediaUploadFileClient(file("valid.zip")), null);

  const removableQueued = queueItem("queued.jpg", "queued");
  const removableError = { ...queueItem("error.jpg", "error"), status: "error" as const, retryable: true };
  const uploading = { ...queueItem("uploading.jpg", "uploading"), status: "uploading" as const };
  assert.deepEqual(removeMediaUploadQueueItem([removableQueued, uploading], "queued").map((item) => item.id), ["uploading"]);
  assert.deepEqual(removeMediaUploadQueueItem([removableError, uploading], "error").map((item) => item.id), ["uploading"]);
  assert.equal(removeMediaUploadQueueItem([uploading], "uploading").length, 1);

  let transition = [queueItem("transition.jpg", "transition")];
  transition = updateMediaUploadQueueItem(transition, "transition", { status: "uploading", progress: 40 });
  assert.equal(transition[0].status, "uploading");
  transition = updateMediaUploadQueueItem(transition, "transition", { status: "processing", progress: 100 });
  assert.equal(transition[0].status, "processing");
  transition = updateMediaUploadQueueItem(transition, "transition", { status: "success" });
  assert.equal(transition[0].status, "success");
  assert.equal(retryMediaUploadQueueItem(transition, "transition")[0].status, "success", "success must never return to queued");

  const partial: MediaUploadQueueItem[] = [
    { ...queueItem("a.jpg", "a"), status: "success" },
    { ...queueItem("b.jpg", "b"), status: "success" },
    { ...queueItem("c.jpg", "c"), status: "error", retryable: true, error: "failed" }
  ];
  assert.deepEqual(summarizeMediaUploadQueue(partial), {
    queued: 0, uploading: 0, processing: 0, success: 2, error: 1, retryableErrors: 1,
    totalSize: partial.reduce((sum, item) => sum + item.file.size, 0)
  });
  const retried = retryFailedMediaUploads(partial);
  assert.deepEqual(retried.filter((item) => item.status === "queued").map((item) => item.id), ["c"]);
  assert.deepEqual(retried.filter((item) => item.status === "success").map((item) => item.id), ["a", "b"]);

  const responseItem = { id: "1", kind: "image", url: "/uploads/media/images/a.jpg", displayName: "a.jpg", detailUrl: "/admin/media/images/1", size: 3, mimeType: "image/jpeg" };
  assert.deepEqual(parseMediaUploadResponse(200, JSON.stringify({ ok: true, item: responseItem })), { ok: true, item: responseItem });
  assert.deepEqual(parseMediaUploadResponse(400, JSON.stringify({ ok: false, message: "具体错误" })), { ok: false, message: "具体错误" });
  assert.deepEqual(parseMediaUploadResponse(403, JSON.stringify({ ok: false })), { ok: false, message: "登录已过期或没有上传权限。" });
  assert.deepEqual(parseMediaUploadResponse(500, JSON.stringify({ ok: false })), { ok: false, message: "上传失败，请稍后重试。" });
  assert.deepEqual(parseMediaUploadResponse(502, "<html>bad gateway</html>"), { ok: false, message: "服务器响应无效，请稍后重试。" });

  const removed: string[] = [];
  const manifests: string[] = [];
  const warnings: string[] = [];
  await runMediaUploadCompensation({
    originalUrl: "/uploads/media/images/original.jpg",
    variantUrls: ["/uploads/media/images/variants/original-320w.webp", "/uploads/media/images/variants/original-640w.webp"],
    manifestWritten: true
  }, {
    removeFile: async (url) => {
      removed.push(url);
      if (url.includes("320w")) throw new Error("simulated cleanup failure");
    },
    removeManifest: async (url) => { manifests.push(url); },
    warn: (message) => { warnings.push(message); }
  });
  assert.deepEqual(removed, [
    "/uploads/media/images/original.jpg",
    "/uploads/media/images/variants/original-320w.webp",
    "/uploads/media/images/variants/original-640w.webp"
  ]);
  assert.deepEqual(manifests, ["/uploads/media/images/original.jpg"]);
  assert.equal(warnings.length, 1, "one cleanup failure must not stop remaining cleanup");
  assert.equal(isSafeMediaUploadUrl("/uploads/media/images/a.jpg"), true);
  assert.equal(isSafeMediaUploadUrl("/uploads/media/../private/a.jpg"), false);
  assert.equal(isSafeMediaUploadUrl("/uploads/products/a.jpg"), false);

  const assets = [{ id: "one", title: "One" }, { id: "two", title: "Two" }];
  assert.deepEqual(addMediaAssetToCollection(assets, { id: "three", title: "Three" }).map((item) => item.id), ["three", "one", "two"]);
  assert.deepEqual(addMediaAssetToCollection(assets, { id: "one", title: "Updated" }), [{ id: "one", title: "Updated" }, { id: "two", title: "Two" }]);
  const updated = updateMediaAssetInCollection(assets, "two", { title: "Updated Two" });
  assert.deepEqual(updated.assets, [{ id: "one", title: "One" }, { id: "two", title: "Updated Two" }]);
  assert.deepEqual(updateMediaAssetInCollection(assets, "missing", { title: "Missing" }), { assets, item: null });
  assert.deepEqual(removeMediaAssetFromCollection(assets, "one"), { assets: [{ id: "two", title: "Two" }], item: { id: "one", title: "One" } });

  let attempts = 0;
  const retriedMutation = await runMediaAssetMutationWithRetry(async (attempt) => {
    attempts = attempt;
    if (attempt < 3) throw Object.assign(new Error("write conflict"), { code: "P2034" });
    return ["latest", attempt];
  });
  assert.deepEqual(retriedMutation, ["latest", 3]);
  assert.equal(attempts, 3);
  let permanentAttempts = 0;
  await assert.rejects(() => runMediaAssetMutationWithRetry(async () => {
    permanentAttempts += 1;
    throw new Error("permanent");
  }), /permanent/);
  assert.equal(permanentAttempts, 1);

  const validJpeg = file("safe.jpg", { type: "image/jpeg", bytes: new Uint8Array([0xff, 0xd8, 0xff, 0x00]) });
  assert.equal((await validateUploadedFile(validJpeg, "mediaLibraryImage")).extension, "jpg");
  await expectUploadError(file("payload.php", { type: "application/octet-stream" }), "mediaLibraryAttachment", "unsupported_file_type");
  await expectUploadError(file("fake.jpg", { type: "text/plain", bytes: new TextEncoder().encode("not an image") }), "mediaLibraryImage", "unsupported_file_type");
  await expectUploadError(file("fake.jpg", { type: "image/jpeg", bytes: new TextEncoder().encode("not an image") }), "mediaLibraryImage", "invalid_file_content");
  await expectUploadError(file("unsafe.svg", { type: "image/svg+xml", bytes: new TextEncoder().encode("<svg><script>alert(1)</script></svg>") }), "mediaLibraryImage", "invalid_file_content");
  await expectUploadError(file("large.jpg", { size: MEDIA_IMAGE_MAX_SIZE + 1, type: "image/jpeg", bytes: new Uint8Array([0xff, 0xd8, 0xff]) }), "mediaLibraryImage", "file_too_large");
  await expectUploadError(file("large.mp4", { size: MEDIA_VIDEO_MAX_SIZE + 1, type: "video/mp4" }), "mediaLibraryVideo", "file_too_large");
  await expectUploadError(file("large.pdf", { size: MEDIA_ATTACHMENT_MAX_SIZE + 1, type: "application/pdf" }), "mediaLibraryAttachment", "file_too_large");
  assert.throws(() => assertSafeUploadPath("/tmp/uploads/media", "/tmp/uploads/private/file"), /invalid_file_path/);

  const pageSource = await readFile(new URL("../src/app/admin/media/upload/page.tsx", import.meta.url), "utf8");
  const formSource = await readFile(new URL("../src/components/admin/media-upload-form.tsx", import.meta.url), "utf8");
  const routeSource = await readFile(new URL("../src/app/admin/media/upload-handler/route.ts", import.meta.url), "utf8");
  const assetsSource = await readFile(new URL("../src/lib/admin/media-assets.ts", import.meta.url), "utf8");
  assert.match(pageSource, /title="上传媒体"/);
  assert.match(pageSource, /返回媒体文件/);
  assert.match(pageSource, /媒体库中的文件可以通过公开 URL 访问/);
  assert.doesNotMatch(pageSource, /Media library files are public assets/);
  for (const text of ["图片最大 10 MB", "视频和附件最大 100 MB", "选择文件", "待上传文件", "开始上传", "清空队列", "上传结果", "重试全部失败文件", "查看详情", "复制 URL"]) assert.match(formSource, new RegExp(text));
  assert.match(formSource, /role="progressbar"/);
  assert.match(formSource, /aria-valuemin=\{0\}/);
  assert.match(formSource, /aria-valuemax=\{100\}/);
  assert.match(formSource, /aria-valuenow=\{item\.progress\}/);
  assert.match(formSource, /flex flex-wrap/);
  assert.match(formSource, /request\.onerror/);
  assert.match(formSource, /request\.ontimeout/);
  assert.match(formSource, /request\.upload\.onload = \(\) => onProgress\(100, true\)/);
  assert.match(formSource, /status: processing \? "processing" : "uploading"/);
  assert.match(routeSource, /checkSuperAdminAccess/);
  assert.match(routeSource, /status: 403/);
  assert.doesNotMatch(routeSource, /\["admin", "super_admin"\]/);
  assert.match(routeSource, /cleanupFailedMediaUpload/);
  assert.ok(routeSource.indexOf("await addLibraryMediaAsset(asset)") < routeSource.indexOf("await writeAuditLog"));
  assert.match(routeSource, /Media upload audit log failed after successful registration/);
  assert.match(routeSource, /revalidatePath\("\/admin\/media"\)/);
  assert.match(routeSource, /optimizationStatus: asset\.imageOptimization \? "optimized" : "original_only"/);
  assert.match(assetsSource, /prisma\.\$transaction/);
  assert.match(assetsSource, /TransactionIsolationLevel\.Serializable/);
  assert.match(assetsSource, /runMediaAssetMutationWithRetry/);

  console.log("Admin media upload workspace tests passed.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
