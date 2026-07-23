"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { useAdminUnsavedChanges } from "@/components/admin/unsaved-changes-provider";
import { Button } from "@/components/ui/button";
import { routing, type Locale } from "@/i18n/routing";
import { updateContactPageSettings } from "@/lib/settings/contact-settings-actions";
import type { ContactSettings } from "@/lib/settings/contact-settings";

const localeLabels: Record<Locale, string> = {
  zh: "中文", en: "English", es: "Español", fr: "Français", ru: "Русский", ar: "العربية"
};

function CheckboxCard({ name, title, description, defaultChecked }: {
  name: string; title: string; description: string; defaultChecked: boolean;
}) {
  return <label className="flex items-start gap-3 rounded-md border bg-muted/20 p-4 text-sm">
    <input type="checkbox" name={name} value="true" defaultChecked={defaultChecked} className="mt-1 h-4 w-4" />
    <span><span className="block font-medium">{title}</span><span className="mt-1 block text-muted-foreground">{description}</span></span>
  </label>;
}

export function ContactSettingsForm({ settings }: { settings: ContactSettings }) {
  const [activeLocale, setActiveLocale] = useState<Locale>(settings.page.defaultLocale);
  const [pending, startTransition] = useTransition();
  const [toast, setToast] = useState<{ id: number; type: "success" | "error"; message: string } | null>(null);
  const { setUnsavedChangesSource } = useAdminUnsavedChanges();
  const dirtySource = "contact-page-settings";

  useEffect(() => () => setUnsavedChangesSource(dirtySource, false), [setUnsavedChangesSource]);

  return <>
    {toast ? <AdminToast key={toast.id} type={toast.type} message={toast.message} /> : null}
    <div className="mb-5 flex flex-col gap-3 rounded-lg border border-blue-200 bg-blue-50/70 p-4 text-sm text-blue-950 sm:flex-row sm:items-center sm:justify-between dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-100">
      <p>管理联系我们页面的文案、表单展示、地图和 SEO。全站电话、邮箱、地址及社交联系渠道请前往“站点配置 → 联系方式”。</p>
      <div className="flex shrink-0 gap-2"><Button asChild size="sm" variant="outline"><Link href="/admin/settings/contact-channels">联系方式</Link></Button><Button asChild size="sm" variant="outline"><Link href="/admin/notifications">通知管理</Link></Button></div>
    </div>
    <form
      className="space-y-5"
      onChange={() => setUnsavedChangesSource(dirtySource, true)}
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(async () => {
          try {
            const result = await updateContactPageSettings(formData);
            setToast({ id: Date.now(), type: result.ok ? "success" : "error", message: result.message });
            if (result.ok) setUnsavedChangesSource(dirtySource, false);
          } catch {
            setToast({ id: Date.now(), type: "error", message: "联系我们页面保存失败，请稍后再试。" });
          }
        });
      }}
    >
      <section className="space-y-4 rounded-lg border bg-card p-5">
        <div><h2 className="text-lg font-semibold">页面状态</h2><p className="mt-1 text-sm text-muted-foreground">停用后，前台 `/contact-us` 及本地化地址返回 404。</p></div>
        <div className="grid gap-4 lg:grid-cols-3">
          <CheckboxCard name="pageEnabled" title="启用联系我们页面" description="允许访客访问固定的 Contact Us URL。" defaultChecked={settings.page.enabled} />
          <CheckboxCard name="formEnabled" title="显示联系表单" description="关闭后仍可展示页面文案与联系渠道。" defaultChecked={settings.page.formEnabled} />
          <CheckboxCard name="mapEnabled" title="显示地图" description="地图位置统一读取“联系方式”中的地址。" defaultChecked={settings.page.mapEnabled} />
        </div>
        <label className="block max-w-xs space-y-2 text-sm"><span className="font-medium">默认编辑语言</span><select name="defaultLocale" defaultValue={settings.page.defaultLocale} className="h-10 w-full rounded-md border bg-background px-3">{routing.locales.map((locale) => <option key={locale} value={locale}>{localeLabels[locale]}</option>)}</select></label>
      </section>

      <section className="space-y-4 rounded-lg border bg-card p-5">
        <div><h2 className="text-lg font-semibold">表单字段</h2><p className="mt-1 text-sm text-muted-foreground">姓名、Email 和留言为固定显示及必填字段；其余字段可按业务需要调整。</p></div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <CheckboxCard name="showCompanyName" title="显示公司名称" description="允许访客填写公司或组织名称。" defaultChecked={settings.page.fields.showCompanyName} />
          <CheckboxCard name="requireCompanyName" title="公司名称必填" description="仅在显示公司名称时生效。" defaultChecked={settings.page.fields.requireCompanyName} />
          <CheckboxCard name="showPhone" title="显示联系电话" description="保留国家区号与号码组件。" defaultChecked={settings.page.fields.showPhone} />
          <CheckboxCard name="requirePhone" title="联系电话必填" description="仅在显示电话时生效。" defaultChecked={settings.page.fields.requirePhone} />
          <CheckboxCard name="showSubject" title="显示主题" description="允许访客补充留言主题。" defaultChecked={settings.page.fields.showSubject} />
          <CheckboxCard name="requireSubject" title="主题必填" description="仅在显示主题时生效。" defaultChecked={settings.page.fields.requireSubject} />
        </div>
      </section>

      <section className="overflow-hidden rounded-lg border bg-card">
        <div className="border-b p-5"><h2 className="text-lg font-semibold">多语言页面内容与 SEO</h2><p className="mt-1 text-sm text-muted-foreground">六种语言独立保存。未填写的非默认语言会使用内置文案回退。</p></div>
        <div className="flex max-w-full gap-2 overflow-x-auto border-b bg-muted/20 p-3" role="tablist">
          {routing.locales.map((locale) => <button key={locale} type="button" role="tab" aria-selected={activeLocale === locale} onClick={() => setActiveLocale(locale)} className={`shrink-0 rounded-md px-3 py-2 text-sm font-medium ${activeLocale === locale ? "bg-primary text-primary-foreground" : "bg-background hover:bg-muted"}`}>{localeLabels[locale]}</button>)}
        </div>
        {routing.locales.map((locale) => {
          const copy = settings.page.locales[locale];
          return <div key={locale} hidden={activeLocale !== locale} className="space-y-6 p-5" dir={locale === "ar" ? "rtl" : "ltr"}>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="space-y-2 text-sm"><span className="font-medium">页面标题</span><input name={`${locale}_title`} defaultValue={copy.title} className="h-10 w-full rounded-md border bg-background px-3" /></label>
              <label className="space-y-2 text-sm"><span className="font-medium">页面副标题</span><input name={`${locale}_subtitle`} defaultValue={copy.subtitle} className="h-10 w-full rounded-md border bg-background px-3" /></label>
              <label className="space-y-2 text-sm md:col-span-2"><span className="font-medium">页面正文</span><textarea name={`${locale}_body`} defaultValue={copy.body} rows={5} className="w-full rounded-md border bg-background px-3 py-2" /></label>
              <label className="space-y-2 text-sm"><span className="font-medium">表单区域标题</span><input name={`${locale}_formTitle`} defaultValue={copy.formTitle} className="h-10 w-full rounded-md border bg-background px-3" /></label>
              <label className="space-y-2 text-sm"><span className="font-medium">表单区域说明</span><input name={`${locale}_formDescription`} defaultValue={copy.formDescription} className="h-10 w-full rounded-md border bg-background px-3" /></label>
              <label className="space-y-2 text-sm md:col-span-2"><span className="font-medium">提交成功提示</span><textarea name={`${locale}_successMessage`} defaultValue={copy.successMessage} rows={3} className="w-full rounded-md border bg-background px-3 py-2" /></label>
              <label className="space-y-2 text-sm"><span className="font-medium">地图标题</span><input name={`${locale}_mapTitle`} defaultValue={copy.mapTitle} className="h-10 w-full rounded-md border bg-background px-3" /></label>
              <label className="space-y-2 text-sm"><span className="font-medium">地图说明</span><input name={`${locale}_mapDescription`} defaultValue={copy.mapDescription} className="h-10 w-full rounded-md border bg-background px-3" /></label>
            </div>
            <details className="rounded-md border bg-muted/10 p-4"><summary className="cursor-pointer font-semibold">SEO 设置</summary><div className="mt-4 grid gap-4 md:grid-cols-2">
              <label className="space-y-2 text-sm"><span className="font-medium">SEO Title</span><input name={`${locale}_seoTitle`} defaultValue={copy.seoTitle} className="h-10 w-full rounded-md border bg-background px-3" /></label>
              <label className="space-y-2 text-sm"><span className="font-medium">Focus Keyword</span><input name={`${locale}_focusKeyword`} defaultValue={copy.focusKeyword} className="h-10 w-full rounded-md border bg-background px-3" /></label>
              <label className="space-y-2 text-sm md:col-span-2"><span className="font-medium">Meta Description</span><textarea name={`${locale}_metaDescription`} defaultValue={copy.metaDescription} rows={3} className="w-full rounded-md border bg-background px-3 py-2" /></label>
              <label className="space-y-2 text-sm"><span className="font-medium">OG Title</span><input name={`${locale}_ogTitle`} defaultValue={copy.ogTitle} className="h-10 w-full rounded-md border bg-background px-3" /></label>
              <label className="space-y-2 text-sm"><span className="font-medium">OG Image URL</span><input name={`${locale}_ogImageUrl`} defaultValue={copy.ogImageUrl} className="h-10 w-full rounded-md border bg-background px-3" /></label>
              <label className="space-y-2 text-sm md:col-span-2"><span className="font-medium">OG Description</span><textarea name={`${locale}_ogDescription`} defaultValue={copy.ogDescription} rows={3} className="w-full rounded-md border bg-background px-3 py-2" /></label>
            </div></details>
          </div>;
        })}
      </section>
      <div className="sticky bottom-4 z-20 flex justify-end rounded-lg border bg-background p-3 shadow-lg"><Button type="submit" disabled={pending}>{pending ? "保存中..." : "保存联系我们页面"}</Button></div>
    </form>
  </>;
}
