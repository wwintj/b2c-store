"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { useAdminUnsavedChanges } from "@/components/admin/unsaved-changes-provider";
import { Button } from "@/components/ui/button";
import { updateMediaFileInfo } from "@/lib/admin/media-actions";

export function MediaFileInfoForm({
  id,
  productId,
  source,
  initialDisplayName,
  initialRecommendedFileName
}: {
  id: string;
  productId: string;
  source: "library" | "productImage" | "productMetadata";
  initialDisplayName: string;
  initialRecommendedFileName: string;
}) {
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [recommendedFileName, setRecommendedFileName] = useState(initialRecommendedFileName);
  const [saved, setSaved] = useState({ displayName: initialDisplayName, recommendedFileName: initialRecommendedFileName });
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ id: number; type: "success" | "error"; message: string } | null>(null);
  const { setUnsavedChangesSource } = useAdminUnsavedChanges();
  const dirty = useMemo(
    () => displayName.trim() !== saved.displayName || recommendedFileName.trim() !== saved.recommendedFileName,
    [displayName, recommendedFileName, saved]
  );
  const dirtySource = `media-file-info:${source}:${id}`;

  useEffect(() => {
    setUnsavedChangesSource(dirtySource, dirty);
    return () => setUnsavedChangesSource(dirtySource, false);
  }, [dirty, dirtySource, setUnsavedChangesSource]);

  function save() {
    startTransition(async () => {
      const formData = new FormData();
      formData.set("id", id);
      formData.set("productId", productId);
      formData.set("source", source);
      formData.set("displayName", displayName);
      formData.set("recommendedFileName", recommendedFileName);
      try {
        const result = await updateMediaFileInfo(formData);
        if (!result.ok) {
          setFeedback({ id: Date.now(), type: "error", message: result.error === "validation_failed" ? "文件信息保存失败，请检查字段长度。" : "文件信息保存失败，请稍后重试。" });
          return;
        }
        setDisplayName(result.displayName);
        setRecommendedFileName(result.recommendedFileName);
        setSaved({ displayName: result.displayName, recommendedFileName: result.recommendedFileName });
        setFeedback({ id: Date.now(), type: "success", message: "文件信息已保存。" });
      } catch {
        setFeedback({ id: Date.now(), type: "error", message: "文件信息保存请求失败，请稍后重试。" });
      }
    });
  }

  return (
    <div className="space-y-4">
      {feedback ? <AdminToast key={feedback.id} type={feedback.type} message={feedback.message} /> : null}
      <label className="block space-y-1 text-sm">
        <span className="font-medium">Display Name</span>
        <input value={displayName} maxLength={1000} onChange={(event) => setDisplayName(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3" />
      </label>
      <label className="block space-y-1 text-sm">
        <span className="font-medium">Recommended File Name</span>
        <input value={recommendedFileName} maxLength={1000} onChange={(event) => setRecommendedFileName(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3" placeholder="example-product-image.jpg" />
        <span className="block text-xs text-muted-foreground">全局 SEO 建议名称，不会重命名物理文件或修改 URL。</span>
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" disabled={!dirty || pending} onClick={save}>{pending ? "保存中..." : "保存文件信息"}</Button>
        <span className={`text-xs ${dirty ? "text-amber-700" : "text-muted-foreground"}`}>{dirty ? "文件信息有未保存修改" : "文件信息已保存"}</span>
      </div>
    </div>
  );
}
