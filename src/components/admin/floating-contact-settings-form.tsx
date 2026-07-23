"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { useAdminUnsavedChanges } from "@/components/admin/unsaved-changes-provider";
import { Button } from "@/components/ui/button";
import { updateFloatingContactSettings } from "@/lib/settings/contact-settings-actions";
import type { ContactSettings } from "@/lib/settings/contact-settings";

function Toggle({ name, title, description, checked, warning }: { name: string; title: string; description: string; checked: boolean; warning?: string }) {
  return <label className="flex items-start gap-3 rounded-md border bg-muted/20 p-4 text-sm"><input type="checkbox" name={name} value="true" defaultChecked={checked} className="mt-1 h-4 w-4" /><span><span className="block font-medium">{title}</span><span className="mt-1 block text-muted-foreground">{description}</span>{warning ? <span className="mt-2 block text-amber-700 dark:text-amber-400">{warning}</span> : null}</span></label>;
}

export function FloatingContactSettingsForm({ settings }: { settings: ContactSettings }) {
  const [pending, startTransition] = useTransition();
  const [toast, setToast] = useState<{ id: number; type: "success" | "error"; message: string } | null>(null);
  const { setUnsavedChangesSource } = useAdminUnsavedChanges();
  const dirtySource = "floating-contact-settings";
  useEffect(() => () => setUnsavedChangesSource(dirtySource, false), [setUnsavedChangesSource]);

  const hasPhone = Boolean(settings.phoneNumber || settings.phone);
  const hasWhatsapp = Boolean(settings.whatsappNumber || settings.whatsapp);
  const hasWechat = Boolean(settings.wechatId || settings.wechatQrUrl);
  return <>
    {toast ? <AdminToast key={toast.id} type={toast.type} message={toast.message} /> : null}
    <div className="mb-5 flex flex-col gap-3 rounded-lg border border-blue-200 bg-blue-50/70 p-4 text-sm text-blue-950 sm:flex-row sm:items-center sm:justify-between dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-100"><p>控制全站浮动联系按钮的显示方式。按钮使用“联系方式”中配置的联系信息。</p><Button asChild size="sm" variant="outline"><Link href="/admin/settings/contact-channels">管理联系方式</Link></Button></div>
    <form className="space-y-5" onChange={() => setUnsavedChangesSource(dirtySource, true)} onSubmit={(event) => { event.preventDefault(); const formData = new FormData(event.currentTarget); startTransition(async () => { try { const result = await updateFloatingContactSettings(formData); setToast({ id: Date.now(), type: result.ok ? "success" : "error", message: result.message }); if (result.ok) setUnsavedChangesSource(dirtySource, false); } catch { setToast({ id: Date.now(), type: "error", message: "浮动联系按钮保存失败，请稍后再试。" }); } }); }}>
      <section className="space-y-4 rounded-lg border bg-card p-5"><div><h2 className="text-lg font-semibold">显示范围</h2><p className="mt-1 text-sm text-muted-foreground">不使用滚动监听；前台通过响应式样式决定显示范围。</p></div><div className="grid gap-4 lg:grid-cols-3"><Toggle name="enabled" title="总开关" description="关闭后全站不显示任何浮动联系按钮。" checked={settings.floating.enabled} /><Toggle name="desktopEnabled" title="桌面端显示" description="在较宽屏幕显示浮动按钮。" checked={settings.floating.desktopEnabled} /><Toggle name="mobileEnabled" title="移动端显示" description="在手机和平板窄屏显示浮动按钮。" checked={settings.floating.mobileEnabled} /></div><label className="block max-w-xs space-y-2 text-sm"><span className="font-medium">按钮位置</span><select name="position" defaultValue={settings.floating.position} className="h-10 w-full rounded-md border bg-background px-3"><option value="right">右侧</option><option value="left">左侧</option></select></label></section>
      <section className="space-y-4 rounded-lg border bg-card p-5"><div><h2 className="text-lg font-semibold">按钮渠道</h2><p className="mt-1 text-sm text-muted-foreground">缺少有效渠道内容时，保存会被阻止，前台也不会生成无效链接或弹窗。</p></div><div className="grid gap-4 lg:grid-cols-3"><Toggle name="phoneEnabled" title="电话按钮" description={hasPhone ? `当前号码：${settings.phoneCountryCode} ${settings.phoneNumber || settings.phone}` : "尚未配置联系电话。"} checked={settings.floating.phoneEnabled} warning={!hasPhone ? "请先配置联系电话。" : undefined} /><Toggle name="whatsappEnabled" title="WhatsApp 按钮" description={hasWhatsapp ? `当前号码：${settings.whatsappCountryCode} ${settings.whatsappNumber || settings.whatsapp}` : "尚未配置 WhatsApp。"} checked={settings.floating.whatsappEnabled} warning={!hasWhatsapp ? "请先配置 WhatsApp 号码。" : undefined} /><Toggle name="wechatEnabled" title="微信按钮" description={hasWechat ? "已配置微信号或二维码。" : "尚未配置微信号或二维码。"} checked={settings.floating.wechatEnabled} warning={!hasWechat ? "请先配置微信号或二维码。" : undefined} /></div></section>
      <div className="flex justify-end"><Button type="submit" disabled={pending}>{pending ? "保存中..." : "保存浮动按钮设置"}</Button></div>
    </form>
  </>;
}
