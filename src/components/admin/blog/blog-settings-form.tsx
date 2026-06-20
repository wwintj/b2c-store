"use client";

import { useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import { routing, type Locale } from "@/i18n/routing";
import { updateBlogSettings } from "@/lib/admin/blog-settings-actions";
import { getBlogEditorLocaleOrder, type BlogSettings, type BlogSeoSettings } from "@/lib/blog-settings-types";

const localeLabels: Record<Locale, string> = { zh: "中文", en: "English", es: "Español", fr: "Français", ru: "Русский", ar: "العربية" };
function SeoFields({ locale, settings, onChange }: { locale: Locale; settings: BlogSeoSettings; onChange: (field: keyof BlogSeoSettings, value: string) => void }) {
  return <div className="grid gap-4 md:grid-cols-2" dir={locale === "ar" ? "rtl" : undefined}>
    <label className="space-y-2 text-sm"><span className="font-medium">Blog 首页标题 / SEO Title</span><input name={`seoTitle_${locale}`} value={settings.title} onChange={(event) => onChange("title", event.target.value)} className="h-10 w-full rounded-md border bg-background px-3" /></label>
    <label className="space-y-2 text-sm"><span className="font-medium">Focus Keyword</span><input name={`focusKeyword_${locale}`} value={settings.focusKeyword} onChange={(event) => onChange("focusKeyword", event.target.value)} className="h-10 w-full rounded-md border bg-background px-3" /></label>
    <label className="space-y-2 text-sm md:col-span-2"><span className="font-medium">Meta Description</span><textarea name={`metaDescription_${locale}`} value={settings.metaDescription} onChange={(event) => onChange("metaDescription", event.target.value)} rows={3} className="w-full rounded-md border bg-background px-3 py-2" /></label>
    <label className="space-y-2 text-sm"><span className="font-medium">OG Title</span><input name={`ogTitle_${locale}`} value={settings.ogTitle} onChange={(event) => onChange("ogTitle", event.target.value)} className="h-10 w-full rounded-md border bg-background px-3" /></label>
    <label className="space-y-2 text-sm"><span className="font-medium">OG Image URL</span><input name={`ogImage_${locale}`} value={settings.ogImage} onChange={(event) => onChange("ogImage", event.target.value)} className="h-10 w-full rounded-md border bg-background px-3" /></label>
    <label className="space-y-2 text-sm md:col-span-2"><span className="font-medium">OG Description</span><textarea name={`ogDescription_${locale}`} value={settings.ogDescription} onChange={(event) => onChange("ogDescription", event.target.value)} rows={3} className="w-full rounded-md border bg-background px-3 py-2" /></label>
  </div>;
}

function Toggle({ name, label, defaultChecked }: { name: string; label: string; defaultChecked: boolean }) {
  return <label className="flex items-center justify-between gap-4 rounded-md border bg-background px-3 py-2.5 text-sm"><span>{label}</span><input type="checkbox" name={name} defaultChecked={defaultChecked} className="h-4 w-4" /></label>;
}

export function BlogSettingsForm({ settings }: { settings: BlogSettings }) {
  const [editorLocale, setEditorLocale] = useState<Locale>(settings.editing.defaultEditorLocale);
  const localeOrder = getBlogEditorLocaleOrder(editorLocale);
  const secondaryLocales = localeOrder.slice(1);
  const [activeLocale, setActiveLocale] = useState<Locale>(secondaryLocales[0]);
  const [seoValues, setSeoValues] = useState(settings.seo);
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const completedLocales = localeOrder.filter((locale) => seoValues[locale].title && seoValues[locale].metaDescription);

  function updateSeo(locale: Locale, field: keyof BlogSeoSettings, value: string) {
    setSeoValues((current) => ({ ...current, [locale]: { ...current[locale], [field]: value } }));
  }

  function changeEditorLocale(locale: Locale) {
    setEditorLocale(locale);
    setActiveLocale(getBlogEditorLocaleOrder(locale)[1]);
  }

  function submit(formData: FormData) {
    setFeedback(null);
    startTransition(async () => {
      const result = await updateBlogSettings(formData);
      setFeedback({ type: result.ok ? "success" : "error", message: result.message });
    });
  }

  return <form action={submit} className="mx-auto max-w-5xl space-y-6">
    <AdminToast type={feedback?.type} message={feedback?.message} />
    <section className="space-y-4 rounded-md border bg-card p-5 md:p-6"><div><h2 className="text-xl font-semibold">编辑偏好 / Editing Preferences</h2><p className="mt-1 text-sm text-muted-foreground">用于博客文章、分类、标签和 Blog SEO 的后台默认编辑语言，不影响前台语言路由。</p></div><label className="block max-w-sm space-y-2 text-sm"><span className="font-medium">默认编辑语言 / Default Editor Language</span><select name="defaultEditorLocale" value={editorLocale} onChange={(event) => changeEditorLocale(event.target.value as Locale)} className="h-10 w-full rounded-md border bg-background px-3">{routing.locales.map((locale) => <option key={locale} value={locale}>{localeLabels[locale]} ({locale})</option>)}</select></label></section>
    <section className="space-y-5 rounded-md border bg-card p-5 md:p-6">
      <div><h2 className="text-xl font-semibold">博客首页 SEO</h2><p className="mt-1 text-sm text-muted-foreground">用于 /blog 及各语言博客首页 metadata，不影响单篇文章 SEO。</p></div>
      <div><h3 className="mb-3 font-medium">{localeLabels[editorLocale]}（主语言）</h3><SeoFields locale={editorLocale} settings={seoValues[editorLocale]} onChange={(field, value) => updateSeo(editorLocale, field, value)} /></div>
      <details className="rounded-md border"><summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-medium"><span>多语言 SEO</span><span className="text-xs font-normal text-muted-foreground">{completedLocales.length}/6 已完成</span></summary><div className="border-t p-4"><div className="mb-5 flex gap-1 overflow-x-auto pb-1">{secondaryLocales.map((locale) => <button key={locale} type="button" onClick={() => setActiveLocale(locale)} className={activeLocale === locale ? "whitespace-nowrap rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground" : "whitespace-nowrap rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-muted"}>{localeLabels[locale]} {completedLocales.includes(locale) ? "✓" : "–"}</button>)}</div>{secondaryLocales.map((locale) => <div key={locale} className={activeLocale === locale ? "block" : "hidden"}><SeoFields locale={locale} settings={seoValues[locale]} onChange={(field, value) => updateSeo(locale, field, value)} /></div>)}</div></details>
    </section>

    <div className="grid gap-6 lg:grid-cols-2">
      <section className="space-y-4 rounded-md border bg-card p-5"><div><h2 className="text-lg font-semibold">列表显示设置</h2><p className="mt-1 text-sm text-muted-foreground">控制前台博客卡片显示；每页数量为分页预留配置。</p></div><label className="space-y-2 text-sm"><span className="font-medium">每页文章数量</span><input type="number" name="postsPerPage" min={1} max={60} defaultValue={settings.listing.postsPerPage} required className="h-10 w-full rounded-md border bg-background px-3" /></label><div className="space-y-2"><Toggle name="showExcerpt" label="显示摘要" defaultChecked={settings.listing.showExcerpt} /><Toggle name="showCoverImage" label="显示封面图" defaultChecked={settings.listing.showCoverImage} /><Toggle name="showPublishedAt" label="显示发布时间" defaultChecked={settings.listing.showPublishedAt} /><Toggle name="listingShowReadingTime" label="显示阅读时间" defaultChecked={settings.listing.showReadingTime} /><Toggle name="listingShowTags" label="显示标签" defaultChecked={settings.listing.showTags} /></div></section>
      <section className="space-y-4 rounded-md border bg-card p-5"><div><h2 className="text-lg font-semibold">默认内容设置</h2><p className="mt-1 text-sm text-muted-foreground">默认作者仅保存备用，不新增作者字段。</p></div><label className="space-y-2 text-sm"><span className="font-medium">默认封面图 URL</span><input name="defaultCoverImage" defaultValue={settings.defaults.defaultCoverImage} className="h-10 w-full rounded-md border bg-background px-3" /></label><label className="space-y-2 text-sm"><span className="font-medium">默认作者显示名</span><input name="defaultAuthorName" defaultValue={settings.defaults.defaultAuthorName} className="h-10 w-full rounded-md border bg-background px-3" /></label><label className="space-y-2 text-sm"><span className="font-medium">默认文章状态</span><select name="defaultPostStatus" value="draft" disabled className="h-10 w-full rounded-md border bg-muted px-3"><option value="draft">草稿</option></select><span className="block text-xs text-muted-foreground">为避免误发布，新文章固定默认为草稿。</span></label></section>
      <section className="space-y-4 rounded-md border bg-card p-5 lg:col-span-2"><div><h2 className="text-lg font-semibold">前台显示设置</h2><p className="mt-1 text-sm text-muted-foreground">控制文章详情页的目录、阅读时间和标签显示。</p></div><div className="grid gap-2 md:grid-cols-3"><Toggle name="showTableOfContents" label="显示文章目录" defaultChecked={settings.display.showTableOfContents} /><Toggle name="displayShowReadingTime" label="显示阅读时间" defaultChecked={settings.display.showReadingTime} /><Toggle name="displayShowTags" label="显示文章标签" defaultChecked={settings.display.showTags} /></div></section>
      <section className="space-y-4 rounded-md border bg-card p-5 lg:col-span-2"><div><h2 className="text-lg font-semibold">相关文章设置 / Related Posts</h2><p className="mt-1 text-sm text-muted-foreground">文章详情页优先推荐同标签文章，其次同分类文章，再用最新文章补足。</p></div><div className="grid gap-3 md:grid-cols-2"><Toggle name="relatedPostsEnabled" label="显示相关文章" defaultChecked={settings.relatedPosts.enabled} /><label className="space-y-2 text-sm"><span className="font-medium">显示数量</span><input type="number" name="relatedPostsCount" min={1} max={12} defaultValue={settings.relatedPosts.count} required className="h-10 w-full rounded-md border bg-background px-3" /></label><Toggle name="relatedPostsSameTags" label="优先同标签文章" defaultChecked={settings.relatedPosts.showBySameTags} /><Toggle name="relatedPostsSameCategory" label="其次同分类文章" defaultChecked={settings.relatedPosts.showBySameCategory} /></div></section>
    </div>
    <div className="sticky bottom-4 flex justify-end rounded-md border bg-card/95 p-4 shadow-sm backdrop-blur"><Button type="submit" disabled={pending} className="min-w-36">{pending ? "保存中..." : "保存博客设置"}</Button></div>
  </form>;
}
