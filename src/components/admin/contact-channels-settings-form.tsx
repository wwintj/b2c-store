"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { HeaderBrandingMediaPicker } from "@/components/admin/header-branding-media-picker";
import { useAdminUnsavedChanges } from "@/components/admin/unsaved-changes-provider";
import { Button } from "@/components/ui/button";
import { getCountryCallingCodeOptions } from "@/lib/country-calling-codes";
import { updateContactChannelsSettings } from "@/lib/settings/contact-settings-actions";
import type { ContactSettings } from "@/lib/settings/contact-settings";

export function ContactChannelsSettingsForm({ settings }: { settings: ContactSettings }) {
  const [pending, startTransition] = useTransition();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [wechatQrUrl, setWechatQrUrl] = useState(settings.wechatQrUrl);
  const [toast, setToast] = useState<{ id: number; type: "success" | "error"; message: string } | null>(null);
  const { setUnsavedChangesSource } = useAdminUnsavedChanges();
  const dirtySource = "contact-channels-settings";
  const countryOptions = getCountryCallingCodeOptions("zh");

  useEffect(() => () => setUnsavedChangesSource(dirtySource, false), [setUnsavedChangesSource]);

  return <>
    {toast ? <AdminToast key={toast.id} type={toast.type} message={toast.message} /> : null}
    <HeaderBrandingMediaPicker
      open={pickerOpen}
      onClose={() => setPickerOpen(false)}
      title="从媒体库选择微信二维码"
      description="选择现有公开图片作为微信二维码，不会复制或修改媒体文件。"
      onSelect={(image) => {
        setWechatQrUrl(image.url);
        setUnsavedChangesSource(dirtySource, true);
        setPickerOpen(false);
      }}
    />
    <div className="mb-5 rounded-lg border border-blue-200 bg-blue-50/70 p-4 text-sm text-blue-950 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-100">
      统一管理网站各处使用的电话、邮箱、地址、WhatsApp 和微信信息。Footer、联系我们页面、浮动按钮、地图与结构化数据都会读取这里。
    </div>
    <form
      className="space-y-5"
      onChange={() => setUnsavedChangesSource(dirtySource, true)}
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        formData.set("wechatQrUrl", wechatQrUrl);
        startTransition(async () => {
          try {
            const result = await updateContactChannelsSettings(formData);
            setToast({ id: Date.now(), type: result.ok ? "success" : "error", message: result.message });
            if (result.ok) setUnsavedChangesSource(dirtySource, false);
          } catch {
            setToast({ id: Date.now(), type: "error", message: "联系方式保存失败，请稍后再试。" });
          }
        });
      }}
    >
      <section className="space-y-4 rounded-lg border bg-card p-5">
        <div><h2 className="text-lg font-semibold">品牌与基础联系信息</h2><p className="mt-1 text-sm text-muted-foreground">公开显示的信息，不用于配置通知收件人或发件凭据。</p></div>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-2 text-sm"><span className="font-medium">公司或品牌显示名称</span><input name="companyName" defaultValue={settings.companyName} className="h-10 w-full rounded-md border bg-background px-3" /></label>
          <label className="space-y-2 text-sm"><span className="font-medium">联系邮箱</span><input name="contactEmail" type="email" defaultValue={settings.contactEmail} className="h-10 w-full rounded-md border bg-background px-3" /></label>
          <div className="space-y-2 text-sm"><span className="font-medium">联系电话</span><div className="grid gap-3 sm:grid-cols-[180px_minmax(0,1fr)]"><select name="phoneCountryCode" defaultValue={settings.phoneCountryCode} className="h-10 rounded-md border bg-background px-3">{countryOptions.map((option) => <option key={`${option.iso2}-${option.callingCode}`} value={option.callingCode}>{option.label}</option>)}</select><input name="phoneNumber" inputMode="tel" defaultValue={settings.phoneNumber} placeholder="仅填写号码" className="h-10 min-w-0 rounded-md border bg-background px-3" /></div></div>
          <div className="space-y-2 text-sm"><span className="font-medium">WhatsApp 号码</span><div className="grid gap-3 sm:grid-cols-[180px_minmax(0,1fr)]"><select name="whatsappCountryCode" defaultValue={settings.whatsappCountryCode} className="h-10 rounded-md border bg-background px-3">{countryOptions.map((option) => <option key={`wa-${option.iso2}-${option.callingCode}`} value={option.callingCode}>{option.label}</option>)}</select><input name="whatsappNumber" inputMode="tel" defaultValue={settings.whatsappNumber} placeholder="仅填写号码" className="h-10 min-w-0 rounded-md border bg-background px-3" /></div></div>
          <label className="space-y-2 text-sm md:col-span-2"><span className="font-medium">WhatsApp 默认消息</span><textarea name="whatsappMessage" defaultValue={settings.whatsappMessage} rows={3} className="w-full rounded-md border bg-background px-3 py-2" /></label>
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-4 rounded-lg border bg-card p-5">
          <div><h2 className="text-lg font-semibold">微信</h2><p className="mt-1 text-sm text-muted-foreground">二维码直接引用媒体库，不创建新的上传目录。</p></div>
          <label className="block space-y-2 text-sm"><span className="font-medium">微信号</span><input name="wechatId" defaultValue={settings.wechatId} className="h-10 w-full rounded-md border bg-background px-3" /></label>
          <input type="hidden" name="wechatQrUrl" value={wechatQrUrl} />
          {wechatQrUrl ? <div className="flex flex-col gap-4 rounded-md border bg-muted/20 p-4 sm:flex-row sm:items-center"><img src={wechatQrUrl} alt="当前微信二维码" className="h-36 w-36 rounded-md border bg-background object-contain" /><div className="flex flex-wrap gap-2"><Button type="button" variant="outline" onClick={() => setPickerOpen(true)}>更换二维码</Button><Button type="button" variant="destructive" onClick={() => { setWechatQrUrl(""); setUnsavedChangesSource(dirtySource, true); }}>清除</Button></div></div> : <Button type="button" variant="outline" onClick={() => setPickerOpen(true)}>从媒体库选择二维码</Button>}
        </div>
        <div className="space-y-4 rounded-lg border bg-card p-5">
          <div><h2 className="text-lg font-semibold">营业时间</h2><p className="mt-1 text-sm text-muted-foreground">用于 Contact 页面和其他公开联系区域。</p></div>
          <textarea name="businessHours" defaultValue={settings.businessHours} rows={6} placeholder="例如：周一至周五 09:00–18:00" className="w-full rounded-md border bg-background px-3 py-2" />
        </div>
      </section>

      <section className="space-y-4 rounded-lg border bg-card p-5">
        <div><h2 className="text-lg font-semibold">统一地址</h2><p className="mt-1 text-sm text-muted-foreground">地图定位、Footer 和 LocalBusiness 结构化数据优先读取这组地址。</p></div>
        <label className="block space-y-2 text-sm"><span className="font-medium">完整显示地址</span><textarea name="address" defaultValue={settings.address} rows={3} className="w-full rounded-md border bg-background px-3 py-2" /></label>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <label className="space-y-2 text-sm"><span className="font-medium">国家 / 地区</span><input name="country" defaultValue={settings.country} className="h-10 w-full rounded-md border bg-background px-3" /></label>
          <label className="space-y-2 text-sm"><span className="font-medium">省 / 州</span><input name="region" defaultValue={settings.region} className="h-10 w-full rounded-md border bg-background px-3" /></label>
          <label className="space-y-2 text-sm"><span className="font-medium">城市</span><input name="city" defaultValue={settings.city} className="h-10 w-full rounded-md border bg-background px-3" /></label>
          <label className="space-y-2 text-sm md:col-span-2"><span className="font-medium">详细地址</span><input name="streetAddress" defaultValue={settings.streetAddress} className="h-10 w-full rounded-md border bg-background px-3" /></label>
          <label className="space-y-2 text-sm"><span className="font-medium">邮政编码</span><input name="postalCode" defaultValue={settings.postalCode} className="h-10 w-full rounded-md border bg-background px-3" /></label>
        </div>
      </section>
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between"><Button asChild type="button" variant="outline"><Link href="/admin/settings/floating-contact">配置浮动联系按钮</Link></Button><Button type="submit" disabled={pending}>{pending ? "保存中..." : "保存联系方式"}</Button></div>
    </form>
  </>;
}
