"use client";

import { type FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";

export function ProductImageUploadForm({ productId }: { productId: string }) {
  const [fileName, setFileName] = useState("");
  const [progress, setProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const router = useRouter();

  function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = event.currentTarget;
    const fileInput = form.elements.namedItem("imageFile") as HTMLInputElement | null;
    const file = fileInput?.files?.[0];
    if (!file) {
      setToast({ type: "error", message: "請先選擇圖片。" });
      return;
    }

    const formData = new FormData();
    formData.set("imageFile", file);
    const request = new XMLHttpRequest();

    setIsUploading(true);
    setProgress(0);
    setToast(null);

    request.upload.onprogress = (progressEvent) => {
      if (!progressEvent.lengthComputable) {
        return;
      }

      setProgress(Math.round((progressEvent.loaded / progressEvent.total) * 100));
    };
    request.onload = () => {
      setIsUploading(false);
      setProgress(100);

      if (request.status >= 200 && request.status < 300) {
        form.reset();
        setFileName("");
        setToast({ type: "success", message: "产品图片上传成功。" });
        router.refresh();
        return;
      }

      setToast({ type: "error", message: "产品图片上传失败，请检查图片格式和大小。" });
    };
    request.onerror = () => {
      setIsUploading(false);
      setToast({ type: "error", message: "产品图片上传失败，请稍后再试。" });
    };
    request.open("POST", `/admin/products/${productId}/images`);
    request.send(formData);
  }

  return (
    <form onSubmit={handleUpload} className="space-y-3 rounded-md border bg-muted/30 p-4">
      {toast ? <AdminToast type={toast.type} message={toast.message} /> : null}
      <input type="hidden" name="productId" value={productId} />
      <label className="block space-y-2 text-sm">
        <span className="font-medium">上傳圖片（單張，最大 10MB）</span>
        <input
          name="imageFile"
          type="file"
          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          className="w-full rounded-md border bg-background px-3 py-2 text-sm"
          disabled={isUploading}
          onChange={(event) => setFileName(event.currentTarget.files?.[0]?.name ?? "")}
        />
      </label>
      {isUploading ? (
        <div className="space-y-1">
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${Math.max(8, progress)}%` }}
            />
          </div>
          <p className="text-xs text-muted-foreground">上傳中... {progress}%</p>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="sm" disabled={isUploading}>
          {isUploading ? "上傳中..." : "上傳圖片"}
        </Button>
        {fileName ? (
          <span className="text-sm text-muted-foreground">已選擇：{fileName}</span>
        ) : (
          <span className="text-sm text-muted-foreground">
            選擇檔案後點擊上傳圖片；需要多張圖片時請重複上傳。
          </span>
        )}
      </div>
    </form>
  );
}
