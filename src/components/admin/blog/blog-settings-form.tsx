"use client";

import { useMemo, useState, useTransition } from "react";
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

export function BlogSettingsForm({ settings, featuredPostOptions }: { settings: BlogSettings; featuredPostOptions: Array<{ id: string; title: string; status: string }> }) {
  const [editorLocale, setEditorLocale] = useState<Locale>(settings.editing.defaultEditorLocale);
  const localeOrder = getBlogEditorLocaleOrder(editorLocale);
  const secondaryLocales = localeOrder.slice(1);
  const [activeLocale, setActiveLocale] = useState<Locale>(secondaryLocales[0]);
  const [seoValues, setSeoValues] = useState(settings.seo);
  const [featuredQuery, setFeaturedQuery] = useState("");
  const [featuredPostIds, setFeaturedPostIds] = useState(settings.featuredPosts.postIds);
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const completedLocales = localeOrder.filter((locale) => seoValues[locale].title && seoValues[locale].metaDescription);
  const featuredOptionsById = useMemo(() => new Map(featuredPostOptions.map((post) => [post.id, post])), [featuredPostOptions]);
  const availableFeaturedPosts = featuredPostOptions.filter((post) => post.status === "published" && !featuredPostIds.includes(post.id) && post.title.toLocaleLowerCase().includes(featuredQuery.trim().toLocaleLowerCase())).slice(0, 12);

  function updateSeo(locale: Locale, field: keyof BlogSeoSettings, value: string) {
    setSeoValues((current) => ({ ...current, [locale]: { ...current[locale], [field]: value } }));
  }

  function changeEditorLocale(locale: Locale) {
    setEditorLocale(locale);
    setActiveLocale(getBlogEditorLocaleOrder(locale)[1]);
  }

  function moveFeaturedPost(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= featuredPostIds.length) return;
    setFeaturedPostIds((current) => {
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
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
      <section className="space-y-4 rounded-md border bg-card p-5"><div><h2 className="text-lg font-semibold">列表显示设置</h2><p className="mt-1 text-sm text-muted-foreground">控制前台博客卡片显示；每页数量为分页预留配置。</p></div><label className="space-y-2 text-sm"><span className="font-medium">每页文章数量</span><input type="number" name="postsPerPage" min={1} max={60} defaultValue={settings.listing.postsPerPage} required className="h-10 w-full rounded-md border bg-background px-3" /></label><div className="space-y-2"><Toggle name="showExcerpt" label="显示摘要" defaultChecked={settings.listing.showExcerpt} /><Toggle name="showCoverImage" label="显示封面图" defaultChecked={settings.listing.showCoverImage} /><Toggle name="showPublishedAt" label="显示发布时间" defaultChecked={settings.listing.showPublishedAt} /></div></section>
      <section className="space-y-4 rounded-md border bg-card p-5"><div><h2 className="text-lg font-semibold">默认内容设置</h2><p className="mt-1 text-sm text-muted-foreground">默认作者仅保存备用，不新增作者字段。</p></div><label className="space-y-2 text-sm"><span className="font-medium">默认封面图 URL</span><input name="defaultCoverImage" defaultValue={settings.defaults.defaultCoverImage} className="h-10 w-full rounded-md border bg-background px-3" /></label><label className="space-y-2 text-sm"><span className="font-medium">默认作者显示名</span><input name="defaultAuthorName" defaultValue={settings.defaults.defaultAuthorName} className="h-10 w-full rounded-md border bg-background px-3" /></label><label className="space-y-2 text-sm"><span className="font-medium">默认文章状态</span><select name="defaultPostStatus" value="draft" disabled className="h-10 w-full rounded-md border bg-muted px-3"><option value="draft">草稿</option></select><span className="block text-xs text-muted-foreground">为避免误发布，新文章固定默认为草稿。</span></label></section>
      <section className="space-y-4 rounded-md border bg-card p-5 lg:col-span-2"><div><h2 className="text-lg font-semibold">前台显示设置</h2><p className="mt-1 text-sm text-muted-foreground">控制 Blog 首页简介、文章目录、标签、阅读时间和分享按钮。</p></div><div className="grid gap-2 md:grid-cols-4"><Toggle name="showIntro" label="显示 Blog 顶部介绍" defaultChecked={settings.display.showIntro} /><Toggle name="showTableOfContents" label="显示文章目录" defaultChecked={settings.display.showTableOfContents} /><Toggle name="showReadingTime" label="显示阅读时间" defaultChecked={settings.display.showReadingTime} /><Toggle name="showTags" label="显示文章标签" defaultChecked={settings.display.showTags} /></div><div className="grid gap-3 rounded-md border bg-muted/20 p-4 md:grid-cols-2"><label className="space-y-2 text-sm"><span className="font-medium">Intro Title</span><input name="introTitle" defaultValue={settings.display.intro.title} className="h-10 w-full rounded-md border bg-background px-3" /></label><label className="space-y-2 text-sm"><span className="font-medium">Intro Subtitle</span><input name="introSubtitle" defaultValue={settings.display.intro.subtitle} className="h-10 w-full rounded-md border bg-background px-3" /></label><label className="space-y-2 text-sm md:col-span-2"><span className="font-medium">Intro Description</span><textarea name="introDescription" defaultValue={settings.display.intro.description} rows={3} className="w-full rounded-md border bg-background px-3 py-2" /></label></div><div className="space-y-3 rounded-md border bg-muted/20 p-4"><Toggle name="shareEnabled" label="显示文章分享按钮" defaultChecked={settings.share.enabled} /><div className="grid gap-2 md:grid-cols-3"><Toggle name="shareFacebook" label="Facebook" defaultChecked={settings.share.platforms.facebook} /><Toggle name="shareX" label="X / Twitter" defaultChecked={settings.share.platforms.x} /><Toggle name="shareLinkedin" label="LinkedIn" defaultChecked={settings.share.platforms.linkedin} /><Toggle name="shareWhatsapp" label="WhatsApp" defaultChecked={settings.share.platforms.whatsapp} /><Toggle name="shareTelegram" label="Telegram" defaultChecked={settings.share.platforms.telegram} /><Toggle name="shareCopyLink" label="Copy Link" defaultChecked={settings.share.platforms.copyLink} /></div></div></section>
      <section className="space-y-4 rounded-md border bg-card p-5 lg:col-span-2"><div><h2 className="text-lg font-semibold">精选文章 / Featured Posts</h2><p className="mt-1 text-sm text-muted-foreground">精选文章会在 Blog 首页优先显示；草稿、回收站或已删除文章不会在前台出现。</p></div><Toggle name="featuredPostsEnabled" label="启用精选文章" defaultChecked={settings.featuredPosts.enabled} /><div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_180px]"><label className="space-y-2 text-sm"><span className="font-medium">Featured 区块标题</span><input name="featuredPostsTitle" defaultValue={settings.featuredPosts.title} className="h-10 w-full rounded-md border bg-background px-3" /></label><label className="space-y-2 text-sm"><span className="font-medium">最多显示</span><input type="number" name="featuredPostsMaxItems" min={1} max={12} defaultValue={settings.featuredPosts.maxItems} required className="h-10 w-full rounded-md border bg-background px-3" /></label></div><Toggle name="featuredPostsExcludeFromLatest" label="精选文章不在最新文章列表重复显示" defaultChecked={settings.featuredPosts.excludeFromLatest} /><div className="grid gap-4 lg:grid-cols-2"><div className="space-y-3"><label className="block space-y-2 text-sm"><span className="font-medium">搜索已发布文章</span><input value={featuredQuery} onChange={(event) => setFeaturedQuery(event.target.value)} placeholder="输入文章标题" className="h-10 w-full rounded-md border bg-background px-3" /></label><div className="max-h-64 space-y-2 overflow-y-auto rounded-md border p-2">{availableFeaturedPosts.length ? availableFeaturedPosts.map((post) => <button key={post.id} type="button" onClick={() => setFeaturedPostIds((current) => [...current, post.id].slice(0, 12))} className="flex w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-start text-sm hover:bg-muted"><span className="min-w-0 break-words">{post.title}</span><span className="shrink-0 text-primary">添加</span></button>) : <p className="p-3 text-sm text-muted-foreground">没有可添加的已发布文章。</p>}</div></div><div className="space-y-2"><p className="text-sm font-medium">已选文章（按显示顺序）</p>{featuredPostIds.length ? featuredPostIds.map((id, index) => { const post = featuredOptionsById.get(id); return <div key={id} className="flex flex-wrap items-center gap-2 rounded-md border bg-background p-2"><input type="hidden" name="featuredPostIds" value={id} /><span className="min-w-0 flex-1 break-words text-sm">{post?.title || `文章 ${id}`}{post && post.status !== "published" ? "（当前非发布状态）" : ""}</span><Button type="button" size="sm" variant="outline" disabled={index === 0} onClick={() => moveFeaturedPost(index, -1)}>上移</Button><Button type="button" size="sm" variant="outline" disabled={index === featuredPostIds.length - 1} onClick={() => moveFeaturedPost(index, 1)}>下移</Button><Button type="button" size="sm" variant="ghost" onClick={() => setFeaturedPostIds((current) => current.filter((item) => item !== id))}>移除</Button></div>; }) : <p className="rounded-md border bg-muted/20 p-4 text-sm text-muted-foreground">尚未选择精选文章。</p>}</div></div></section>
      <section className="space-y-4 rounded-md border bg-card p-5 lg:col-span-2"><div><h2 className="text-lg font-semibold">相关文章设置 / Related Posts</h2><p className="mt-1 text-sm text-muted-foreground">文章详情页优先推荐同标签文章，其次同分类文章，再用最新文章补足。</p></div><div className="grid gap-3 md:grid-cols-2"><Toggle name="relatedPostsEnabled" label="显示相关文章" defaultChecked={settings.relatedPosts.enabled} /><label className="space-y-2 text-sm"><span className="font-medium">显示数量</span><input type="number" name="relatedPostsCount" min={1} max={12} defaultValue={settings.relatedPosts.count} required className="h-10 w-full rounded-md border bg-background px-3" /></label><Toggle name="relatedPostsSameTags" label="优先同标签文章" defaultChecked={settings.relatedPosts.showBySameTags} /><Toggle name="relatedPostsSameCategory" label="其次同分类文章" defaultChecked={settings.relatedPosts.showBySameCategory} /></div></section>
    </div>
    <div className="sticky bottom-2 flex justify-end rounded-md border bg-card/95 p-3 shadow-sm backdrop-blur sm:bottom-4 sm:p-4"><Button type="submit" disabled={pending} className="w-full min-w-36 sm:w-auto">{pending ? "保存中..." : "保存博客设置"}</Button></div>
  </form>;
}
