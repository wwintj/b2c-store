import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { BlogPostForm } from "@/components/admin/blog-post-form";
import { getBlogCategories, getBlogTags } from "@/lib/blog";
import { prisma } from "@/lib/prisma";
import { getBlogSettings } from "@/lib/blog-settings";
import { getSeoSiteDefaults } from "@/lib/seo/metadata";
import { getSearchEngineSubmissionSettings } from "@/lib/seo/search-engine-submission-settings";
import { getSiteLanguageSettings } from "@/lib/settings/site-language-settings";
import { collectBlogLifecyclePaths, summarizeBlogSeoLifecycleStatus } from "@/lib/seo/blog-url-lifecycle";
import { getUrlLifecycleSettings } from "@/lib/seo/url-lifecycle-settings";

function indexNowMessage(query: {
  ixn?: string;
  ixnCount?: string;
  ixnSkipped?: string;
  ixnReason?: string;
  ixnError?: string;
}) {
  const skipped = query.ixnSkipped ? `；跳过语言：${query.ixnSkipped}` : "";
  if (query.ixn === "submitted") {
    return {
      className: "border-sky-300 bg-sky-50 text-sky-800",
      text: `IndexNow 已提交 ${query.ixnCount || "0"} 个 URL${skipped}。`
    };
  }

  if (query.ixn === "failed") {
    return {
      className: "border-amber-300 bg-amber-50 text-amber-900",
      text: `文章已保存，但 IndexNow 提交失败：${query.ixnError || "请稍后到 Search Engines 页面手动重试"}${skipped}。`
    };
  }

  if (query.ixn === "skipped") {
    const reasonLabels: Record<string, string> = {
      not_published: "文章不是 published 状态",
      indexnow_disabled: "IndexNow 未启用",
      missing_indexnow_key: "IndexNow key 未配置",
      no_urls: "没有可提交的已发布多语言 URL",
      invalid_site_url: "Site URL 无效",
      no_same_origin_urls: "没有符合当前站点域名的 URL"
    };
    return {
      className: "border-slate-300 bg-slate-50 text-slate-700",
      text: `IndexNow 未提交：${reasonLabels[query.ixnReason || ""] || "已跳过"}${skipped}。`
    };
  }

  return null;
}

export default async function EditBlogPostPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; error?: string; ixn?: string; ixnCount?: string; ixnSkipped?: string; ixnReason?: string; ixnError?: string; seoRedirectCount?: string; seoRedirectLocales?: string }> }) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const settings = await getBlogSettings();
  const editorLocale = settings.editing.defaultEditorLocale;
  const [post, categories, tags, seoDefaults, searchSettings, languageSettings, lifecycleSettings] = await Promise.all([prisma.blogPost.findUnique({ where: { id }, include: { translations: true, tags: true } }), getBlogCategories(editorLocale), getBlogTags(editorLocale, true), getSeoSiteDefaults(), getSearchEngineSubmissionSettings(), getSiteLanguageSettings(), getUrlLifecycleSettings()]);
  if (!post) notFound();
  const indexNow = indexNowMessage(query);
  const lifecyclePaths = await collectBlogLifecyclePaths(post.translations);
  const seoLifecycleStatus = summarizeBlogSeoLifecycleStatus({
    status: post.status,
    paths: lifecyclePaths.map((item) => item.path),
    rules: lifecycleSettings.rules
  });
  return <AdminShell title="編輯博客文章" description="管理發布狀態、多語言正文與 SEO。" callbackUrl={`/admin/blog/posts/${id}/edit`}>
    {query.saved ? <div className="mb-5 rounded-md border border-emerald-300 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">文章已成功儲存。</div> : null}
    {query.seoRedirectCount ? <div className="mb-5 rounded-md border border-sky-300 bg-sky-50 p-3 text-sm font-medium text-sky-800">检测到 {query.seoRedirectCount} 个语言的文章 URL 发生变化，已为旧 URL 创建 301 重定向{query.seoRedirectLocales ? `（${query.seoRedirectLocales}）` : ""}。</div> : null}
    {indexNow ? <div className={`mb-5 rounded-md border p-3 text-sm font-medium ${indexNow.className}`}>{indexNow.text}</div> : null}
    {query.error ? <div className="mb-5 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{query.error === "slug_exists" ? "同一語言的 slug 已存在。" : "請至少完整填寫一種語言的標題、slug 和正文。"}</div> : null}
    <BlogPostForm post={post} seoLifecycleStatus={seoLifecycleStatus} initialDirty={Boolean(query.error)} initialSaveStatus={query.saved ? "saved" : query.error ? "error" : "idle"} defaultEditorLocale={editorLocale} enabledLocales={languageSettings.enabledLocales} defaultOgImage={seoDefaults.defaultOgImage} indexNow={{ enabled: searchSettings.indexNow.enabled, keyConfigured: Boolean(searchSettings.indexNow.key) }} categories={categories.map((item) => ({ id: item.id, name: item.translation?.name || "未命名" }))} tags={tags.map((item) => ({ id: item.id, name: item.translation?.name || "未命名" }))} />
  </AdminShell>;
}
