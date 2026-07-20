"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { AlertTriangle, Loader2, X } from "lucide-react";
import { permanentlyDeleteProduct } from "@/lib/admin/catalog-actions";
import type { PermanentProductDeleteImpact } from "@/lib/admin/deleted-product-service";
import { Button } from "@/components/ui/button";

type ImpactResponse =
  | { ok: true; productName: string; impact: PermanentProductDeleteImpact }
  | { ok: false; error: string };

function PermanentDeleteSubmit({ enabled }: { enabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="destructive" disabled={!enabled || pending} aria-disabled={!enabled || pending}>
      {pending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />正在彻底删除…</> : "确认彻底删除"}
    </Button>
  );
}

export function PermanentProductDeleteDialog({
  productId,
  productName,
  returnTo,
  triggerClassName
}: {
  productId: string;
  productName: string;
  returnTo: string;
  triggerClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [impact, setImpact] = useState<PermanentProductDeleteImpact | null>(null);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        window.setTimeout(() => triggerRef.current?.focus(), 0);
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
      ) ?? []);
      if (!focusable.length) return;
      const firstFocusable = focusable[0];
      const lastFocusable = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === firstFocusable) {
        event.preventDefault();
        lastFocusable.focus();
      } else if (!event.shiftKey && document.activeElement === lastFocusable) {
        event.preventDefault();
        firstFocusable.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setLoading(true);
    setImpact(null);
    setLoadError("");
    fetch(`/admin/products/deleted/${encodeURIComponent(productId)}/impact`, {
      cache: "no-store",
      signal: controller.signal
    })
      .then(async (response) => ({ response, body: await response.json() as ImpactResponse }))
      .then(({ response, body }) => {
        if (!response.ok || !body.ok) throw new Error("impact_load_failed");
        if (body.productName !== productName) throw new Error("product_name_changed");
        setImpact(body.impact);
      })
      .catch((error) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setLoadError("无法加载删除影响，已禁止继续操作。请关闭后重试。");
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [open, productId, productName]);

  function closeDialog() {
    setOpen(false);
    setConfirmation("");
    setImpact(null);
    setLoadError("");
    window.setTimeout(() => triggerRef.current?.focus(), 0);
  }

  const matches = confirmation.trim() === productName;

  return (
    <>
      <Button ref={triggerRef} type="button" size="sm" variant="outline" className={`border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800 ${triggerClassName ?? ""}`} onClick={() => setOpen(true)}>
        彻底删除
      </Button>
      {open ? (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) closeDialog(); }}>
          <div ref={dialogRef} role="alertdialog" aria-modal="true" aria-labelledby={`permanent-delete-title-${productId}`} aria-describedby={`permanent-delete-description-${productId}`} className="max-h-[calc(100vh-2rem)] w-full max-w-2xl overflow-y-auto rounded-xl border bg-background shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b p-5">
              <div className="flex gap-3">
                <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-red-600" />
                <div>
                  <h2 id={`permanent-delete-title-${productId}`} className="text-lg font-semibold">彻底删除产品</h2>
                  <p id={`permanent-delete-description-${productId}`} className="mt-1 text-sm text-muted-foreground">此操作无法撤销。请输入完整产品名称后才能继续。</p>
                </div>
              </div>
              <button type="button" className="rounded-md p-1 text-muted-foreground hover:bg-muted" aria-label="关闭永久删除对话框" onClick={closeDialog}><X className="h-5 w-5" /></button>
            </div>

            <div className="space-y-5 p-5">
              <p className="text-sm">准备彻底删除：<strong className="break-words">{productName}</strong></p>
              <div className="rounded-lg border border-red-200 bg-red-50/60 p-4 text-sm text-red-900">
                <p className="font-medium">将永久删除：</p>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  <li>产品及多语言内容</li><li>商品 Slug 和历史跳转</li><li>商品变体与图片关联</li><li>商品评价及追加评价</li><li>购物车中的该商品</li>
                </ul>
                <p className="mt-3">历史订单和订单商品快照会保留，但不再关联该产品。</p>
              </div>

              {loading ? <div className="flex items-center gap-2 rounded-lg border p-4 text-sm text-muted-foreground" role="status"><Loader2 className="h-4 w-4 animate-spin" />正在加载删除影响…</div> : null}
              {loadError ? <p className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">{loadError}</p> : null}
              {impact ? (
                <dl className="grid gap-2 rounded-lg border bg-muted/20 p-4 text-sm sm:grid-cols-2">
                  <div>多语言内容：<strong>{impact.translations}</strong> 条</div><div>Slug 历史：<strong>{impact.slugRedirects}</strong> 条</div>
                  <div>商品变体：<strong>{impact.variants}</strong> 个</div><div>商品图片：<strong>{impact.images}</strong> 张</div>
                  <div>商品评价：<strong>{impact.reviews}</strong> 条</div><div>追加评价：<strong>{impact.reviewEditRequests}</strong> 条</div>
                  <div>购物车项目：<strong>{impact.cartItems}</strong> 条</div><div>历史订单项目：<strong>{impact.orderItems}</strong> 条（保留）</div>
                  <div>商品独享本地文件：<strong>{impact.localFiles}</strong> 个</div><div>共享媒体库资源：<strong>{impact.sharedMediaReferences}</strong> 个（不删除原文件）</div>
                </dl>
              ) : null}

              <form action={permanentlyDeleteProduct} className="space-y-4">
                <input type="hidden" name="id" value={productId} />
                <input type="hidden" name="returnTo" value={returnTo} />
                <label className="block space-y-2 text-sm font-medium">
                  <span>请输入产品名称以确认：<span className="break-words font-mono">{productName}</span></span>
                  <input ref={inputRef} name="confirmationName" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="off" className="h-10 w-full rounded-md border bg-background px-3" aria-invalid={confirmation.length > 0 && !matches} />
                </label>
                <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
                  <Button type="button" variant="outline" onClick={closeDialog}>取消</Button>
                  <PermanentDeleteSubmit enabled={Boolean(impact) && matches && !loadError} />
                </div>
              </form>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
