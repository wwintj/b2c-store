"use client";

import { useRef, useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import { routing, type Locale } from "@/i18n/routing";
import { updateAboutPageSettings } from "@/lib/settings/about-settings-actions";
import type { AboutPageLocaleSettings, AboutPageSettings } from "@/lib/settings/about-settings";

const inputClass = "h-10 w-full rounded-md border bg-background px-3";
const textareaClass = "w-full rounded-md border bg-background px-3 py-2";
const localeLabels: Record<Locale, string> = { en: "English", zh: "中文", es: "Español", fr: "Français", ru: "Русский", ar: "العربية" };

function Section({ title, description, children, open = false }: { title: string; description: string; children: React.ReactNode; open?: boolean }) {
  return <details open={open} className="group rounded-md border bg-card"><summary className="cursor-pointer list-none px-4 py-4 marker:hidden"><div className="flex items-center justify-between gap-4"><div><h2 className="font-semibold">{title}</h2><p className="mt-1 text-sm text-muted-foreground">{description}</p></div><span className="text-lg text-muted-foreground transition-transform group-open:rotate-45">+</span></div></summary><div className="space-y-4 border-t p-4">{children}</div></details>;
}

function Toggle({ name, label, checked }: { name: string; label: string; checked: boolean }) {
  return <label className="flex items-center gap-3 rounded-md border bg-muted/30 p-3 text-sm"><input type="checkbox" name={name} value="true" defaultChecked={checked} className="h-4 w-4" /><span className="font-medium">{label}</span></label>;
}

function Field({ label, name, value, placeholder, maxLength = 240 }: { label: string; name: string; value: string; placeholder?: string; maxLength?: number }) {
  return <label className="block space-y-2 text-sm"><span className="font-medium">{label}</span><input name={name} defaultValue={value} placeholder={placeholder} maxLength={maxLength} className={inputClass} /></label>;
}

function Textarea({ label, name, value, rows = 4, maxLength = 1000 }: { label: string; name: string; value: string; rows?: number; maxLength?: number }) {
  return <label className="block space-y-2 text-sm"><span className="font-medium">{label}</span><textarea name={name} defaultValue={value} rows={rows} maxLength={maxLength} className={textareaClass} /></label>;
}

function LocaleEditor({ locale, settings }: { locale: Locale; settings: AboutPageLocaleSettings }) {
  const name = (field: string) => `${locale}_${field}`;
  const advantages = Array.from({ length: 6 }, (_, index) => settings.advantages.items[index] ?? { title: "", description: "", icon: "" });
  const stats = Array.from({ length: 6 }, (_, index) => settings.stats.items[index] ?? { value: "", label: "" });
  const gallery = Array.from({ length: 6 }, (_, index) => settings.gallery.items[index] ?? { imageUrl: "", imageAlt: "", title: "" });

  return <div className="space-y-4" dir={locale === "ar" ? "rtl" : "ltr"}>
    <Section title="页面 SEO" description="搜索结果、社交分享与当前语言 URL 设置。" open>
      <Field label="Slug" name={name("seoSlug")} value={settings.seo.slug} placeholder="about-us" maxLength={120} />
      <p className="text-xs text-muted-foreground">只可使用小写字母、数字和短横线；默认 about-us。</p>
      <div className="grid gap-4 md:grid-cols-2"><Field label="SEO Title" name={name("seoTitle")} value={settings.seo.title} maxLength={180} /><Field label="Focus Keyword" name={name("seoFocusKeyword")} value={settings.seo.focusKeyword} maxLength={180} /></div>
      <Textarea label="SEO Description" name={name("seoDescription")} value={settings.seo.description} rows={3} maxLength={500} />
      <div className="grid gap-4 md:grid-cols-2"><Field label="OG Title" name={name("seoOgTitle")} value={settings.seo.ogTitle} maxLength={180} /><Field label="OG Image URL" name={name("seoOgImageUrl")} value={settings.seo.ogImageUrl} placeholder="/uploads/... 或 https://..." maxLength={1000} /></div>
      <Textarea label="OG Description" name={name("seoOgDescription")} value={settings.seo.ogDescription} rows={3} maxLength={500} />
      <Field label="OG Image ALT" name={name("seoOgImageAlt")} value={settings.seo.ogImageAlt} />
      <div className="grid gap-4 md:grid-cols-2"><Field label="Twitter Title" name={name("seoTwitterTitle")} value={settings.seo.twitterTitle} maxLength={180} /><Field label="Twitter Image URL" name={name("seoTwitterImageUrl")} value={settings.seo.twitterImageUrl} placeholder="/uploads/... 或 https://..." maxLength={1000} /></div>
      <Textarea label="Twitter Description" name={name("seoTwitterDescription")} value={settings.seo.twitterDescription} rows={3} maxLength={500} />
    </Section>

    <Section title="顶部 Hero" description="页面第一屏的标题、说明与可选图片。" open>
      <Toggle name={name("heroEnabled")} label="显示 Hero" checked={settings.hero.enabled} />
      <div className="grid gap-4 md:grid-cols-2"><Field label="Eyebrow" name={name("heroEyebrow")} value={settings.hero.eyebrow} /><Field label="Title" name={name("heroTitle")} value={settings.hero.title} /></div>
      <Textarea label="Description" name={name("heroDescription")} value={settings.hero.description} />
      <div className="grid gap-4 md:grid-cols-2"><Field label="Image URL" name={name("heroImageUrl")} value={settings.hero.imageUrl} placeholder="/uploads/... 或 https://..." maxLength={1000} /><Field label="Image ALT" name={name("heroImageAlt")} value={settings.hero.imageAlt} /></div>
    </Section>

    <Section title="公司介绍" description="公司简介与可选的左右图片布局。">
      <Toggle name={name("introEnabled")} label="显示公司介绍" checked={settings.intro.enabled} />
      <Field label="Title" name={name("introTitle")} value={settings.intro.title} /><Textarea label="Content" name={name("introContent")} value={settings.intro.content} rows={8} maxLength={10000} />
      <div className="grid gap-4 md:grid-cols-2"><Field label="Image URL" name={name("introImageUrl")} value={settings.intro.imageUrl} placeholder="/uploads/... 或 https://..." maxLength={1000} /><Field label="Image ALT" name={name("introImageAlt")} value={settings.intro.imageAlt} /></div>
      <label className="block space-y-2 text-sm"><span className="font-medium">Image Position</span><select name={name("introImagePosition")} defaultValue={settings.intro.imagePosition} className={inputClass}><option value="left">Left</option><option value="right">Right</option></select></label>
    </Section>

    <Section title="使命 / 愿景 / 价值观" description="固定三栏内容，空字段不会生成空卡片。">
      <Toggle name={name("missionVisionEnabled")} label="显示使命、愿景与价值观" checked={settings.missionVision.enabled} />
      {(["mission", "vision", "values"] as const).map((key) => <div key={key} className="grid gap-4 rounded-md border p-3 md:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)]"><Field label={`${key} Title`} name={name(`${key}Title`)} value={settings.missionVision[`${key}Title`]} /><Textarea label={`${key} Description`} name={name(`${key}Description`)} value={settings.missionVision[`${key}Description`]} rows={3} /></div>)}
    </Section>

    <Section title="为什么选择我们" description="最多 6 张优势卡片；Icon 可填 Emoji 或简短文字。">
      <Toggle name={name("advantagesEnabled")} label="显示优势区块" checked={settings.advantages.enabled} /><Field label="Section Title" name={name("advantagesTitle")} value={settings.advantages.title} /><Textarea label="Section Description" name={name("advantagesDescription")} value={settings.advantages.description} />
      <div className="grid gap-4 xl:grid-cols-2">{advantages.map((item, index) => <div key={index} className="space-y-3 rounded-md border p-3"><p className="text-sm font-semibold">优势 {index + 1}</p><Field label="Title" name={name(`advantageTitle_${index}`)} value={item.title} /><Textarea label="Description" name={name(`advantageDescription_${index}`)} value={item.description} rows={3} /><Field label="Icon / Emoji" name={name(`advantageIcon_${index}`)} value={item.icon} maxLength={40} /></div>)}</div>
    </Section>

    <Section title="公司数据" description="最多 6 组数据，例如年资、市场或产品数量。">
      <Toggle name={name("statsEnabled")} label="显示公司数据" checked={settings.stats.enabled} /><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{stats.map((item, index) => <div key={index} className="space-y-3 rounded-md border p-3"><Field label={`Value ${index + 1}`} name={name(`statValue_${index}`)} value={item.value} maxLength={80} /><Field label="Label" name={name(`statLabel_${index}`)} value={item.label} /></div>)}</div>
    </Section>

    <Section title="图片展示" description="最多 6 张图片；URL 留空的项目不会渲染。">
      <Toggle name={name("galleryEnabled")} label="显示图片展示" checked={settings.gallery.enabled} /><Field label="Section Title" name={name("galleryTitle")} value={settings.gallery.title} /><Textarea label="Section Description" name={name("galleryDescription")} value={settings.gallery.description} />
      <div className="grid gap-4 xl:grid-cols-2">{gallery.map((item, index) => <div key={index} className="space-y-3 rounded-md border p-3"><p className="text-sm font-semibold">图片 {index + 1}</p><Field label="Image URL" name={name(`galleryImageUrl_${index}`)} value={item.imageUrl} placeholder="/uploads/... 或 https://..." maxLength={1000} /><Field label="Image ALT" name={name(`galleryImageAlt_${index}`)} value={item.imageAlt} /><Field label="Title" name={name(`galleryTitle_${index}`)} value={item.title} /></div>)}</div>
    </Section>

    <Section title="底部联系 CTA" description="引导访客前往联系页或其它站内/外链接。">
      <Toggle name={name("ctaEnabled")} label="显示 CTA" checked={settings.cta.enabled} /><Field label="Title" name={name("ctaTitle")} value={settings.cta.title} /><Textarea label="Description" name={name("ctaDescription")} value={settings.cta.description} />
      <div className="grid gap-4 md:grid-cols-2"><Field label="Button Text" name={name("ctaButtonText")} value={settings.cta.buttonText} maxLength={120} /><Field label="Button URL" name={name("ctaButtonUrl")} value={settings.cta.buttonUrl} placeholder="/contact-us" maxLength={1000} /></div>
    </Section>
  </div>;
}

export function AboutPageSettingsForm({ settings }: { settings: AboutPageSettings }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [activeLocale, setActiveLocale] = useState<Locale>(settings.defaultLocale);
  const [pending, startTransition] = useTransition();
  const [toast, setToast] = useState<{ id: number; type: "success" | "error"; message: string } | null>(null);

  function copyEnglishToCurrent() {
    if (activeLocale === "en" || !formRef.current) return;
    const controls = formRef.current.elements;
    Array.from(controls).forEach((element) => {
      if (!(element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement)) return;
      if (!element.name.startsWith("en_")) return;
      const target = controls.namedItem(`${activeLocale}_${element.name.slice(3)}`);
      if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement)) return;
      if (element instanceof HTMLInputElement && element.type === "checkbox" && target instanceof HTMLInputElement) target.checked = element.checked;
      else target.value = element.value;
    });
    setToast({ id: Date.now(), type: "success", message: `已复制 English 内容到 ${localeLabels[activeLocale]}，保存后生效。` });
  }

  return <form ref={formRef} className="space-y-5" onSubmit={(event) => {
    event.preventDefault(); const formData = new FormData(event.currentTarget); setToast(null);
    startTransition(async () => { try { const result = await updateAboutPageSettings(formData); setToast({ id: Date.now(), type: result.ok ? "success" : "error", message: result.message }); } catch { setToast({ id: Date.now(), type: "error", message: "保存失败，请稍后再试。" }); } });
  }}>
    {toast ? <AdminToast key={toast.id} type={toast.type} message={toast.message} /> : null}
    <div className="rounded-md border bg-card p-4"><label className="block max-w-xs space-y-2 text-sm"><span className="font-medium">默认回退语言</span><select name="defaultLocale" defaultValue={settings.defaultLocale} className={inputClass}>{routing.locales.map((locale) => <option key={locale} value={locale}>{localeLabels[locale]}</option>)}</select></label><p className="mt-2 text-xs text-muted-foreground">当前语言没有内容时，前台自动使用此语言内容。</p></div>
    <div className="flex flex-wrap gap-2 border-b pb-3" role="tablist" aria-label="About Us 内容语言">{routing.locales.map((locale) => <button key={locale} type="button" role="tab" aria-selected={activeLocale === locale} onClick={() => setActiveLocale(locale)} className={`rounded-md px-4 py-2 text-sm font-medium transition-colors ${activeLocale === locale ? "bg-primary text-primary-foreground" : "border bg-background hover:bg-muted"}`}>{localeLabels[locale]}</button>)}</div>
    <div className="flex justify-end"><Button type="button" variant="outline" onClick={copyEnglishToCurrent} disabled={activeLocale === "en"}>复制 English 到当前语言</Button></div>
    {routing.locales.map((locale) => <div key={locale} hidden={activeLocale !== locale}><LocaleEditor locale={locale} settings={settings.locales[locale]} /></div>)}
    <div className="sticky bottom-4 flex justify-end rounded-md border bg-background/95 p-3 shadow-sm backdrop-blur"><Button type="submit" disabled={pending}>{pending ? "保存中..." : "保存 About Us 设置"}</Button></div>
  </form>;
}
