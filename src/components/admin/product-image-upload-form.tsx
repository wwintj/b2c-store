"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { uploadProductImage } from "@/lib/admin/catalog-actions";

export function ProductImageUploadForm({ productId }: { productId: string }) {
  const [fileName, setFileName] = useState("");

  return (
    <form action={uploadProductImage} className="space-y-3 rounded-md border bg-muted/30 p-4">
      <input type="hidden" name="productId" value={productId} />
      <label className="block space-y-2 text-sm">
        <span className="font-medium">上傳圖片（單張，最大 10MB）</span>
        <input
          name="imageFile"
          type="file"
          accept=".jpg,.jpeg,.png,.webp,.svg,image/jpeg,image/png,image/webp,image/svg+xml"
          className="w-full rounded-md border bg-background px-3 py-2 text-sm"
          onChange={(event) => setFileName(event.currentTarget.files?.[0]?.name ?? "")}
        />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="sm">上傳圖片</Button>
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
