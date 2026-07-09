import { AdminShell } from "@/components/admin-shell";
import { BlogPostForm } from "@/components/admin/blog-post-form";
import { getBlogCategories, getBlogTags } from "@/lib/blog";
import { getBlogSettings } from "@/lib/blog-settings";
import { getSeoSiteDefaults } from "@/lib/seo/metadata";
import { getSearchEngineSubmissionSettings } from "@/lib/seo/search-engine-submission-settings";
import { getSiteLanguageSettings } from "@/lib/settings/site-language-settings";

export default async function NewBlogPostPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const settings = await getBlogSettings();
  const editorLocale = settings.editing.defaultEditorLocale;
  const [categories, tags, seoDefaults, searchSettings, languageSettings] = await Promise.all([getBlogCategories(editorLocale, true), getBlogTags(editorLocale, true), getSeoSiteDefaults(), getSearchEngineSubmissionSettings(), getSiteLanguageSettings()]);
  return <AdminShell title="新增博客文章" description="建立文章并填写所需语言内容。" callbackUrl="/admin/blog/posts/new">{error ? <div className="mb-5 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error === "slug_exists" ? "同一語言的 slug 已存在。" : "請至少完整填寫一種語言的標題、slug 和正文。"}</div> : null}<BlogPostForm initialDirty={Boolean(error)} initialSaveStatus={error ? "error" : "idle"} defaultCoverImage={settings.defaults.defaultCoverImage} defaultEditorLocale={editorLocale} enabledLocales={languageSettings.enabledLocales} defaultOgImage={seoDefaults.defaultOgImage} indexNow={{ enabled: searchSettings.indexNow.enabled, keyConfigured: Boolean(searchSettings.indexNow.key) }} categories={categories.map((item) => ({ id: item.id, name: item.translation?.name || "未命名" }))} tags={tags.map((item) => ({ id: item.id, name: item.translation?.name || "未命名" }))} /></AdminShell>;
}
