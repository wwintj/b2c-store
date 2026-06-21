"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import { regenerateMediaImageVariants } from "@/lib/admin/media-actions";

export function MediaImageOptimizationButton({ id, productId, source }: { id: string; productId: string; source: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [toast, setToast] = useState<{ id: number; type: "success" | "error"; message: string } | null>(null);
  return <>
    {toast ? <AdminToast key={toast.id} type={toast.type} message={toast.message} /> : null}
    <Button type="button" variant="outline" className="w-full" disabled={pending} onClick={() => startTransition(async () => {
      const data = new FormData();
      data.set("id", id);
      data.set("productId", productId);
      data.set("source", source);
      try {
        const result = await regenerateMediaImageVariants(data);
        setToast({ id: Date.now(), type: result.ok ? "success" : "error", message: result.ok ? "优化图片已重新生成。" : result.error === "unsupported_format" ? "该格式不支持生成优化图。" : "生成失败，请稍后再试。" });
        if (result.ok) router.refresh();
      } catch {
        setToast({ id: Date.now(), type: "error", message: "生成失败，请稍后再试。" });
      }
    })}>{pending ? "生成中…" : "重新生成优化图"}</Button>
  </>;
}
