import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { Button } from "@/components/ui/button";
import { savePolicyPage } from "@/lib/admin/content-page-actions";
import {
  fallbackPolicyPage,
  getAdminPolicyPage,
  isPolicyPageKey
} from "@/lib/content/policies";
import { routing, type Locale } from "@/i18n/routing";

const localeLabels: Record<Locale, string> = {
  zh: "中文",
  en: "English",
  es: "Español",
  fr: "Français",
  ru: "Русский",
  ar: "العربية"
};

const errorMessages: Record<string, string> = {
  invalid_translation: "请检查标题、Slug 和正文内容。",
  default: "保存失败，请稍后再试。"
};

function translationFor(
  page: Awaited<ReturnType<typeof getAdminPolicyPage>>,
  key: Parameters<typeof fallbackPolicyPage>[0],
  locale: Locale
) {
  const existing = page?.translations.find((translation) => translation.locale === locale);
  const fallback = fallbackPolicyPage(key, locale).translation;

  return {
    title: existing?.title ?? fallback.title,
    slug: existing?.slug ?? fallback.slug,
    content: existing?.content ?? fallback.content,
    seoTitle: existing?.seoTitle ?? fallback.seoTitle ?? "",
    focusKeyword: existing?.focusKeyword ?? fallback.focusKeyword ?? "",
    metaDescription: existing?.metaDescription ?? fallback.metaDescription ?? "",
    ogTitle: existing?.ogTitle ?? fallback.ogTitle ?? "",
    ogDescription: existing?.ogDescription ?? fallback.ogDescription ?? "",
    ogImageUrl: existing?.ogImageUrl ?? fallback.ogImageUrl ?? ""
  };
}

export default async function EditPolicyPage({
  params,
  searchParams
}: {
  params: Promise<{ key: string }>;
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const [{ key }, query] = await Promise.all([params, searchParams]);

  if (!isPolicyPageKey(key)) {
    notFound();
  }

  const page = await getAdminPolicyPage(key);
  if (!page) {
    notFound();
  }

  const zhTitle = translationFor(page, key, "zh").title;

  return (
    <AdminShell title={`编辑政策页面：${zhTitle}`} description="维护政策页面多语言正文、状态和 SEO 设置。">
      <div className="space-y-5">
        {query.saved ? (
          <div className="rounded-md border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            政策页面已保存。
          </div>
        ) : null}
        {query.error ? (
          <div className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {errorMessages[query.error] ?? errorMessages.default}
          </div>
        ) : null}

        <form action={savePolicyPage} className="space-y-6">
          <input type="hidden" name="key" value={key} />

          <section className="grid gap-4 rounded-md border bg-card p-4 md:grid-cols-3">
            <label className="block space-y-2 text-sm">
              <span className="font-medium">状态</span>
              <select name="status" defaultValue={page.status} className="h-10 w-full rounded-md border bg-background px-3">
                <option value="published">published / 已发布</option>
                <option value="draft">draft / 草稿</option>
              </select>
            </label>
            <label className="block space-y-2 text-sm">
              <span className="font-medium">排序</span>
              <input name="sortOrder" type="number" defaultValue={page.sortOrder} className="h-10 w-full rounded-md border bg-background px-3" />
            </label>
            <div className="flex items-end gap-2">
              <Button asChild type="button" variant="outline">
                <Link href="/admin/content/policies">返回列表</Link>
              </Button>
              <Button asChild type="button" variant="ghost">
                <Link href={`/${key}`} target="_blank">查看前台</Link>
              </Button>
            </div>
          </section>

          <div className="space-y-4">
            {routing.locales.map((locale) => {
              const translation = translationFor(page, key, locale);

              return (
                <details key={locale} className="rounded-md border bg-card p-4" open={locale === "zh" || locale === "en"}>
                  <summary className="cursor-pointer text-base font-semibold">
                    {localeLabels[locale]} 内容与 SEO
                  </summary>
                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    <label className="block space-y-2 text-sm">
                      <span className="font-medium">页面标题</span>
                      <input name={`${locale}Title`} defaultValue={translation.title} className="h-10 w-full rounded-md border bg-background px-3" required />
                    </label>
                    <label className="block space-y-2 text-sm">
                      <span className="font-medium">Slug</span>
                      <input name={`${locale}Slug`} defaultValue={translation.slug} className="h-10 w-full rounded-md border bg-background px-3 font-mono text-sm" required />
                      <span className="text-xs text-muted-foreground">只允许小写字母、数字和短横线，保存时会自动规范化。</span>
                    </label>
                    <label className="block space-y-2 text-sm md:col-span-2">
                      <span className="font-medium">正文</span>
                      <textarea name={`${locale}Content`} defaultValue={translation.content} className="min-h-[280px] w-full rounded-md border bg-background px-3 py-2 font-mono text-sm leading-6" />
                      <span className="text-xs text-muted-foreground">支持简单 Markdown：段落、## 标题、- 列表。</span>
                    </label>
                    <label className="block space-y-2 text-sm">
                      <span className="font-medium">SEO Title</span>
                      <input name={`${locale}SeoTitle`} defaultValue={translation.seoTitle ?? ""} className="h-10 w-full rounded-md border bg-background px-3" />
                    </label>
                    <label className="block space-y-2 text-sm">
                      <span className="font-medium">Focus Keyword</span>
                      <input name={`${locale}FocusKeyword`} defaultValue={translation.focusKeyword ?? ""} className="h-10 w-full rounded-md border bg-background px-3" />
                    </label>
                    <label className="block space-y-2 text-sm md:col-span-2">
                      <span className="font-medium">Meta Description</span>
                      <textarea name={`${locale}MetaDescription`} defaultValue={translation.metaDescription ?? ""} className="min-h-20 w-full rounded-md border bg-background px-3 py-2" />
                      <span className="text-xs text-muted-foreground">建议 120-160 字符。</span>
                    </label>
                    <label className="block space-y-2 text-sm">
                      <span className="font-medium">OG Title</span>
                      <input name={`${locale}OgTitle`} defaultValue={translation.ogTitle ?? ""} className="h-10 w-full rounded-md border bg-background px-3" />
                    </label>
                    <label className="block space-y-2 text-sm">
                      <span className="font-medium">OG Image URL</span>
                      <input name={`${locale}OgImageUrl`} defaultValue={translation.ogImageUrl ?? ""} className="h-10 w-full rounded-md border bg-background px-3" />
                    </label>
                    <label className="block space-y-2 text-sm md:col-span-2">
                      <span className="font-medium">OG Description</span>
                      <textarea name={`${locale}OgDescription`} defaultValue={translation.ogDescription ?? ""} className="min-h-20 w-full rounded-md border bg-background px-3 py-2" />
                    </label>
                  </div>
                </details>
              );
            })}
          </div>

          <Button type="submit">保存政策页面</Button>
        </form>
      </div>
    </AdminShell>
  );
}
