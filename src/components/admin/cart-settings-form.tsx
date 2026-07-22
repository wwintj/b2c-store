"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { UnsavedStatusIndicator } from "@/components/admin/unsaved-status-indicator";
import { useAdminUnsavedChanges } from "@/components/admin/unsaved-changes-provider";
import { Button } from "@/components/ui/button";
import { updateCartSettings } from "@/lib/settings/cart-settings-actions";

const dirtySource = "cart-settings";

export function CartSettingsForm({ enabled }: { enabled: boolean }) {
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const [isDirty, setIsDirty] = useState(false);
  const [pending, startTransition] = useTransition();
  const { setUnsavedChangesSource } = useAdminUnsavedChanges();
  const router = useRouter();

  useEffect(() => () => setUnsavedChangesSource(dirtySource, false), [setUnsavedChangesSource]);

  const markDirty = (dirty: boolean) => {
    setIsDirty(dirty);
    setUnsavedChangesSource(dirtySource, dirty);
  };

  return (
    <div className="space-y-5">
      <AdminToast type={status === "error" ? "error" : "success"} message={status === "saved" ? "购物车设置已保存。" : status === "error" ? "购物车设置保存失败，请稍后重试。" : ""} />
      <section className={`rounded-lg border p-4 ${enabled ? "border-emerald-200 bg-emerald-50/60" : "bg-card"}`}>
        <p className="text-sm text-muted-foreground">当前销售模式</p>
        <h2 className="mt-1 text-lg font-semibold">{enabled ? "商城销售已启用" : "展示 / 询盘模式"}</h2>
        <p className="mt-2 text-sm text-muted-foreground">关闭购物车不会删除商品价格和订单数据，只会隐藏前台销售入口。</p>
      </section>

      <UnsavedStatusIndicator isDirty={isDirty} isSaving={pending} saveStatus={status} errorMessage="购物车设置保存失败，修改仍未保存" />

      <form
        className="space-y-5"
        onChange={() => markDirty(true)}
        onSubmit={(event) => {
          event.preventDefault();
          setStatus("idle");
          const formData = new FormData(event.currentTarget);
          startTransition(async () => {
            try {
              const result = await updateCartSettings(formData);
              if (result.ok) {
                markDirty(false);
                router.refresh();
              }
              setStatus(result.ok ? "saved" : "error");
            } catch {
              setStatus("error");
            }
          });
        }}
      >
        <section className="space-y-4 rounded-lg border bg-card p-4">
          <div><h2 className="text-lg font-semibold">前台销售总开关</h2><p className="mt-1 text-sm text-muted-foreground">统一管理前台价格、会员入口、购物车和购买按钮。</p></div>
          <label className="flex items-start gap-3 rounded-md border bg-muted/30 p-4 text-sm">
            <input type="checkbox" name="enabled" value="true" defaultChecked={enabled} className="mt-1 h-4 w-4" />
            <span><span className="block font-medium">启用商城销售、会员与购物车功能</span><span className="mt-1 block text-muted-foreground">开启后显示价格、会员入口、购物车和购买按钮；关闭后网站保持产品展示与询盘能力。</span></span>
          </label>
        </section>
        <Button type="submit" disabled={pending}>{pending ? "保存中..." : "保存设置"}</Button>
      </form>

      <div className="flex flex-wrap gap-2">
        <Link href="/admin/store-settings" className="inline-flex rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted">查看商店概览</Link>
        <Link href="/products" className="inline-flex rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted">打开前台产品列表</Link>
      </div>
    </div>
  );
}
