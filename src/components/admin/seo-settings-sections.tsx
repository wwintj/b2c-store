"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { HeaderBrandingMediaPicker } from "@/components/admin/header-branding-media-picker";
import {
  HomepageSeoAiAssistant,
  type HomepageSeoAiStatus
} from "@/components/admin/homepage-seo-ai-assistant";
import { useAdminUnsavedChanges } from "@/components/admin/unsaved-changes-provider";
import { Button } from "@/components/ui/button";
import { routing, type Locale } from "@/i18n/routing";
import {
  saveFaqSeoSettings,
  saveHomepageSeoSettings,
  saveSeoCoreSettings,
  saveSeoCrawlSettings,
  saveSeoSitemapSettings
} from "@/lib/seo/seo-settings-actions";
import {
  applyHomepageSeoAiDraft,
  type HomepageSeoAiDraft
} from "@/lib/seo/homepage-seo-ai";
import {
  joinPathList,
  type FaqSeoLocaleSettings,
  type HomepageSeoLocaleSettings,
  type SeoSettings
} from "@/lib/seo/seo-settings";

const inputClass = "h-10 w-full rounded-md border bg-background px-3 text-sm";
const textareaClass = "min-h-32 w-full rounded-md border bg-background px-3 py-2 text-sm";
const homepageSeoLocales = [
  ["zh", "中文"],
  ["en", "English"],
  ["es", "Español"],
  ["fr", "Français"],
  ["ru", "Русский"],
  ["ar", "العربية"]
] as const satisfies ReadonlyArray<readonly [Locale, string]>;

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-2 text-sm">
      <span className="font-medium">{label}</span>
      {children}
      {hint ? <span className="block text-xs text-muted-foreground">{hint}</span> : null}
    </label>
  );
}

function CheckboxField({
  name,
  title,
  defaultChecked,
  description
}: {
  name: string;
  title: string;
  defaultChecked: boolean;
  description?: string;
}) {
  return (
    <label className="flex items-start gap-3 rounded-md border bg-muted/30 p-4 text-sm">
      <input type="checkbox" name={name} value="true" defaultChecked={defaultChecked} className="mt-0.5 h-4 w-4" />
      <span>
        <span className="block font-medium">{title}</span>
        {description ? <span className="mt-1 block text-muted-foreground">{description}</span> : null}
      </span>
    </label>
  );
}

function useSectionSave(successMessage: string, onSuccess?: () => void) {
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  function submit(action: (formData: FormData) => Promise<{ ok: boolean; error?: string }>, formData: FormData) {
    setFeedback(null);
    startTransition(async () => {
      try {
        const result = await action(formData);
        if (!result.ok) {
          setFeedback({
            type: "error",
            message: result.error === "invalid_site_url"
              ? "站点主域名必须是有效的 http:// 或 https:// 地址。"
              : result.error === "invalid_og_image_url"
                ? "OG 图片必须使用媒体库路径，或有效的 http:// / https:// 地址。"
                : result.error === "invalid_crawl_path"
                  ? "抓取与 Noindex 路径必须以 / 开头，且不能包含协议或通配符。"
                : "保存失败，请稍后重试。"
          });
          return;
        }
        setFeedback({ type: "success", message: successMessage });
        onSuccess?.();
      } catch {
        setFeedback({ type: "error", message: "保存失败，请稍后重试。" });
      }
    });
  }

  return { pending, feedback, submit };
}

function cloneHomepageSeoLocales(settings: SeoSettings) {
  return Object.fromEntries(
    routing.locales.map((locale) => [locale, { ...settings.home.locales[locale] }])
  ) as Record<Locale, HomepageSeoLocaleSettings>;
}

function cloneFaqSeoLocales(settings: SeoSettings) {
  return Object.fromEntries(
    routing.locales.map((locale) => [locale, { ...settings.faq.locales[locale] }])
  ) as Record<Locale, FaqSeoLocaleSettings>;
}

function SaveButton({ pending, children }: { pending: boolean; children: React.ReactNode }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex h-10 items-center rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? "保存中..." : children}
    </button>
  );
}

export function SeoCoreSettingsForm({ settings }: { settings: SeoSettings }) {
  const save = useSectionSave("站点 SEO 设置已保存。");

  return (
    <form
      className="space-y-5 rounded-xl border bg-card p-5"
      onSubmit={(event) => {
        event.preventDefault();
        save.submit(saveSeoCoreSettings, new FormData(event.currentTarget));
      }}
    >
      <AdminToast type={save.feedback?.type} message={save.feedback?.message} />
      <div>
        <h2 className="text-xl font-semibold">基础 SEO 元数据</h2>
        <p className="mt-1 text-sm text-muted-foreground">管理站点域名、默认标题、描述和分享图片，不包含 Sitemap 或抓取规则。</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <CheckboxField name="enabled" title="启用 SEO 输出" defaultChecked={settings.enabled} />
        <CheckboxField name="indexingEnabled" title="允许搜索引擎收录" defaultChecked={settings.indexingEnabled} />
        <Field label="站点主域名" hint="保存时会自动移除末尾斜线。">
          <input name="siteUrl" required defaultValue={settings.siteUrl} className={inputClass} placeholder="https://example.com" />
        </Field>
        <Field label="默认 Open Graph 图片 URL">
          <input name="defaultOgImage" defaultValue={settings.defaultOgImage} className={inputClass} placeholder="/uploads/..." />
        </Field>
        <Field label="默认 SEO 标题">
          <input name="defaultTitle" defaultValue={settings.defaultTitle} className={inputClass} />
        </Field>
        <Field label="默认 SEO 描述">
          <input name="defaultDescription" defaultValue={settings.defaultDescription} className={inputClass} />
        </Field>
      </div>
      <SaveButton pending={save.pending}>保存基础 SEO</SaveButton>
    </form>
  );
}

export function HomepageSeoSettingsForm({
  settings,
  aiStatus
}: {
  settings: SeoSettings;
  aiStatus: HomepageSeoAiStatus;
}) {
  const dirtySource = "homepage-seo-settings";
  const { setUnsavedChangesSource } = useAdminUnsavedChanges();
  const [activeLocale, setActiveLocale] = useState<Locale>("zh");
  const [values, setValues] = useState(() => cloneHomepageSeoLocales(settings));
  const [pickerOpen, setPickerOpen] = useState(false);
  const [aiDraftApplied, setAiDraftApplied] = useState(false);
  const save = useSectionSave("首页 SEO 设置已保存。", () => {
    setUnsavedChangesSource(dirtySource, false);
    setAiDraftApplied(false);
  });

  useEffect(() => () => setUnsavedChangesSource(dirtySource, false), [setUnsavedChangesSource]);

  function updateValue(locale: Locale, field: keyof HomepageSeoLocaleSettings, value: string) {
    setValues((current) => ({
      ...current,
      [locale]: {
        ...current[locale],
        [field]: value
      }
    }));
    setUnsavedChangesSource(dirtySource, true);
  }

  function applyAiDraft(draft: HomepageSeoAiDraft, selectedFields: ReadonlySet<string>) {
    setValues((currentValues) => applyHomepageSeoAiDraft(currentValues, draft, selectedFields));
    setAiDraftApplied(true);
    setUnsavedChangesSource(dirtySource, true);
  }

  const current = values[activeLocale];

  return (
    <>
      <form
        id="homepage-seo"
        className="scroll-mt-24 space-y-5 rounded-xl border bg-card p-5"
        onChange={() => setUnsavedChangesSource(dirtySource, true)}
        onSubmit={(event) => {
          event.preventDefault();
          save.submit(saveHomepageSeoSettings, new FormData(event.currentTarget));
        }}
      >
        <AdminToast type={save.feedback?.type} message={save.feedback?.message} />
        <div>
          <h2 className="text-xl font-semibold">首页 SEO</h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            六种语言分别管理首页搜索摘要和分享预览。首页 URL 与 Canonical 由系统按当前语言自动生成，不提供 Permalink 修改。
          </p>
        </div>

        <div className="flex flex-wrap gap-2 border-b pb-4" role="tablist" aria-label="首页 SEO 语言">
          {homepageSeoLocales.map(([locale, label]) => (
            <button
              key={locale}
              type="button"
              role="tab"
              aria-selected={activeLocale === locale}
              onClick={() => setActiveLocale(locale)}
              className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                activeLocale === locale
                  ? "bg-primary text-primary-foreground"
                  : "border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <HomepageSeoAiAssistant
          aiStatus={aiStatus}
          values={values}
          activeLocale={activeLocale}
          onApply={applyAiDraft}
        />

        {aiDraftApplied ? (
          <div className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100" role="status">
            <p className="font-medium">AI 草稿尚未保存</p>
            <p className="mt-1">草稿只应用到了当前表单。请检查六语言内容并点击“保存首页 SEO”；刷新页面会丢失这些修改。</p>
          </div>
        ) : null}

        {routing.locales.flatMap((locale) => (
          (Object.keys(values[locale]) as Array<keyof HomepageSeoLocaleSettings>).map((field) => (
            locale === activeLocale ? null : (
              <input key={`${locale}-${field}`} type="hidden" name={`${locale}_${field}`} value={values[locale][field]} />
            )
          ))
        ))}

        <div
          key={activeLocale}
          role="tabpanel"
          className="grid gap-4 md:grid-cols-2"
          dir={activeLocale === "ar" ? "rtl" : "ltr"}
        >
          <Field label="SEO 标题" hint={`建议 10–70 个字符；当前 ${current.title.length} 个字符。`}>
            <input
              name={`${activeLocale}_title`}
              value={current.title}
              onChange={(event) => updateValue(activeLocale, "title", event.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label="Focus Keyword" hint="用于后台 SEO 检查，不输出非标准 HTML meta 标签。">
            <input
              name={`${activeLocale}_focusKeyword`}
              value={current.focusKeyword}
              onChange={(event) => updateValue(activeLocale, "focusKeyword", event.target.value)}
              className={inputClass}
            />
          </Field>
          <div className="md:col-span-2">
            <Field label="Meta Description" hint={`建议 50–170 个字符；当前 ${current.metaDescription.length} 个字符。`}>
              <textarea
                name={`${activeLocale}_metaDescription`}
                value={current.metaDescription}
                onChange={(event) => updateValue(activeLocale, "metaDescription", event.target.value)}
                className={textareaClass}
              />
            </Field>
          </div>
          <Field label="OG 标题" hint="留空时依次回退到本语言 SEO 标题、English 和全站默认值。">
            <input
              name={`${activeLocale}_ogTitle`}
              value={current.ogTitle}
              onChange={(event) => updateValue(activeLocale, "ogTitle", event.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label="OG 描述" hint="留空时依次回退到本语言 Meta Description、English 和全站默认值。">
            <textarea
              name={`${activeLocale}_ogDescription`}
              value={current.ogDescription}
              onChange={(event) => updateValue(activeLocale, "ogDescription", event.target.value)}
              className="min-h-24 w-full rounded-md border bg-background px-3 py-2 text-sm"
            />
          </Field>
          <div className="space-y-3 md:col-span-2">
            <Field label="OG 图片 URL" hint="支持媒体库公开路径，或 http://、https:// 图片地址。留空时回退到 English 和全站默认 OG 图片。">
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  name={`${activeLocale}_ogImageUrl`}
                  value={current.ogImageUrl}
                  onChange={(event) => updateValue(activeLocale, "ogImageUrl", event.target.value)}
                  className={inputClass}
                  placeholder="/uploads/... 或 https://..."
                  dir="ltr"
                />
                <Button type="button" variant="outline" onClick={() => setPickerOpen(true)}>
                  从媒体库选择
                </Button>
                {current.ogImageUrl ? (
                  <Button type="button" variant="outline" onClick={() => updateValue(activeLocale, "ogImageUrl", "")}>
                    清除
                  </Button>
                ) : null}
              </div>
            </Field>
            {current.ogImageUrl ? (
              <div className="overflow-hidden rounded-lg border bg-muted/30 p-3">
                <p className="mb-2 text-xs font-medium text-muted-foreground">分享图片预览</p>
                <img
                  src={current.ogImageUrl}
                  alt={`${homepageSeoLocales.find(([locale]) => locale === activeLocale)?.[1] || activeLocale} 首页 OG 预览`}
                  className="aspect-[1.91/1] w-full max-w-xl rounded-md border bg-background object-contain"
                />
              </div>
            ) : null}
          </div>
        </div>

        <SaveButton pending={save.pending}>保存首页 SEO</SaveButton>
      </form>

      <HeaderBrandingMediaPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(image) => {
          updateValue(activeLocale, "ogImageUrl", image.url);
          setPickerOpen(false);
        }}
        title="从媒体库选择首页 OG 图片"
        description="选择现有公开图片作为当前语言首页的分享预览图。"
      />
    </>
  );
}

export function FaqSeoSettingsForm({ settings }: { settings: SeoSettings }) {
  const dirtySource = "faq-seo-settings";
  const { setUnsavedChangesSource } = useAdminUnsavedChanges();
  const [activeLocale, setActiveLocale] = useState<Locale>("zh");
  const [values, setValues] = useState(() => cloneFaqSeoLocales(settings));
  const [pickerOpen, setPickerOpen] = useState(false);
  const save = useSectionSave("FAQ 页面 SEO 已保存。", () => {
    setUnsavedChangesSource(dirtySource, false);
  });
  useEffect(() => () => setUnsavedChangesSource(dirtySource, false), [setUnsavedChangesSource]);

  function updateValue(locale: Locale, field: keyof FaqSeoLocaleSettings, value: string) {
    setValues((current) => ({
      ...current,
      [locale]: { ...current[locale], [field]: value }
    }));
    setUnsavedChangesSource(dirtySource, true);
  }

  const current = values[activeLocale];

  return (
    <>
      <form
        id="faq-seo"
        className="scroll-mt-24 space-y-5 rounded-xl border bg-card p-5"
        onChange={() => setUnsavedChangesSource(dirtySource, true)}
        onSubmit={(event) => {
          event.preventDefault();
          save.submit(saveFaqSeoSettings, new FormData(event.currentTarget));
        }}
      >
        <AdminToast type={save.feedback?.type} message={save.feedback?.message} />
        <div>
          <h2 className="text-xl font-semibold">FAQ 页面 SEO</h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            六种语言分别管理 `/faq` 的搜索摘要和分享预览。Canonical 与 hreflang 由系统自动生成，不提供 Permalink 修改。
          </p>
        </div>
        <div className="flex flex-wrap gap-2 border-b pb-4" role="tablist" aria-label="FAQ 页面 SEO 语言">
          {homepageSeoLocales.map(([locale, label]) => (
            <button
              key={locale}
              type="button"
              role="tab"
              aria-selected={activeLocale === locale}
              onClick={() => setActiveLocale(locale)}
              className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                activeLocale === locale
                  ? "bg-primary text-primary-foreground"
                  : "border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {routing.locales.flatMap((locale) => (
          (Object.keys(values[locale]) as Array<keyof FaqSeoLocaleSettings>).map((field) => (
            locale === activeLocale ? null : (
              <input key={`${locale}-${field}`} type="hidden" name={`${locale}_${field}`} value={values[locale][field]} />
            )
          ))
        ))}
        <div role="tabpanel" className="grid gap-4 md:grid-cols-2" dir={activeLocale === "ar" ? "rtl" : "ltr"}>
          <Field label="SEO 标题" hint={`建议 10–70 个字符；当前 ${current.title.length} 个字符。`}>
            <input name={`${activeLocale}_title`} value={current.title} onChange={(event) => updateValue(activeLocale, "title", event.target.value)} className={inputClass} />
          </Field>
          <Field label="Focus Keyword" hint="仅用于后台检查，不输出非标准 meta 标签。">
            <input name={`${activeLocale}_focusKeyword`} value={current.focusKeyword} onChange={(event) => updateValue(activeLocale, "focusKeyword", event.target.value)} className={inputClass} />
          </Field>
          <div className="md:col-span-2">
            <Field label="Meta Description" hint={`建议 50–170 个字符；当前 ${current.metaDescription.length} 个字符。`}>
              <textarea name={`${activeLocale}_metaDescription`} value={current.metaDescription} onChange={(event) => updateValue(activeLocale, "metaDescription", event.target.value)} className={textareaClass} />
            </Field>
          </div>
          <Field label="OG 标题" hint="留空时回退到本语言 SEO 标题、English 和静态 FAQ 标题。">
            <input name={`${activeLocale}_ogTitle`} value={current.ogTitle} onChange={(event) => updateValue(activeLocale, "ogTitle", event.target.value)} className={inputClass} />
          </Field>
          <Field label="OG 描述" hint="留空时回退到本语言 Meta Description、English 和静态 FAQ 描述。">
            <textarea name={`${activeLocale}_ogDescription`} value={current.ogDescription} onChange={(event) => updateValue(activeLocale, "ogDescription", event.target.value)} className="min-h-24 w-full rounded-md border bg-background px-3 py-2 text-sm" />
          </Field>
          <div className="space-y-3 md:col-span-2">
            <Field label="OG 图片 URL" hint="支持媒体库公开路径，或 http://、https:// 图片地址。">
              <div className="flex flex-col gap-2 sm:flex-row">
                <input name={`${activeLocale}_ogImageUrl`} value={current.ogImageUrl} onChange={(event) => updateValue(activeLocale, "ogImageUrl", event.target.value)} className={inputClass} placeholder="/uploads/... 或 https://..." dir="ltr" />
                <Button type="button" variant="outline" onClick={() => setPickerOpen(true)}>从媒体库选择</Button>
                {current.ogImageUrl ? <Button type="button" variant="outline" onClick={() => updateValue(activeLocale, "ogImageUrl", "")}>清除</Button> : null}
              </div>
            </Field>
            {current.ogImageUrl ? (
              <div className="overflow-hidden rounded-lg border bg-muted/30 p-3">
                <img src={current.ogImageUrl} alt={`${activeLocale} FAQ OG 预览`} className="aspect-[1.91/1] w-full max-w-xl rounded-md border bg-background object-contain" />
              </div>
            ) : null}
          </div>
        </div>
        <SaveButton pending={save.pending}>保存 FAQ 页面 SEO</SaveButton>
      </form>
      <HeaderBrandingMediaPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(image) => {
          updateValue(activeLocale, "ogImageUrl", image.url);
          setPickerOpen(false);
        }}
        title="从媒体库选择 FAQ OG 图片"
        description="选择现有公开图片作为当前语言 FAQ 页面的分享预览图。"
      />
    </>
  );
}

export function SeoSitemapSettingsForm({ settings }: { settings: SeoSettings }) {
  const save = useSectionSave("Sitemap 设置已保存。");
  const sitemapUrl = `${settings.siteUrl.replace(/\/+$/, "")}/sitemap.xml`;

  return (
    <form
      className="space-y-5 rounded-xl border bg-card p-5"
      onSubmit={(event) => {
        event.preventDefault();
        save.submit(saveSeoSitemapSettings, new FormData(event.currentTarget));
      }}
    >
      <AdminToast type={save.feedback?.type} message={save.feedback?.message} />
      <div>
        <h2 className="text-xl font-semibold">Sitemap 设置</h2>
        <p className="mt-1 break-all text-sm text-muted-foreground">当前地址：{sitemapUrl}</p>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <CheckboxField name="sitemapEnabled" title="启用 Sitemap" defaultChecked={settings.sitemap.enabled} />
        <CheckboxField name="includeHome" title="包含首页" defaultChecked={settings.sitemap.includeHome} />
        <CheckboxField name="includeProducts" title="包含产品列表页" defaultChecked={settings.sitemap.includeProducts} />
        <CheckboxField name="includeProductDetails" title="包含产品详情页" defaultChecked={settings.sitemap.includeProductDetails} />
        <CheckboxField name="includeBlog" title="包含 Blog 列表页" defaultChecked={settings.sitemap.includeBlog} />
        <CheckboxField name="includeBlogPosts" title="包含 Blog 文章页" defaultChecked={settings.sitemap.includeBlogPosts} />
        <CheckboxField name="includeAbout" title="包含关于我们" defaultChecked={settings.sitemap.includeAbout} />
        <CheckboxField name="includeContact" title="包含联系我们" defaultChecked={settings.sitemap.includeContact} />
        <CheckboxField name="includeFaq" title="包含 FAQ 页面" defaultChecked={settings.sitemap.includeFaq} />
      </div>
      <Field
        label="刷新间隔（秒）"
        hint="当前 Sitemap 为动态生成；此值为后续缓存策略保留，不会伪装成已启用的定时刷新。"
      >
        <input name="revalidateSeconds" type="number" min="60" defaultValue={settings.sitemap.revalidateSeconds} className={inputClass} />
      </Field>
      <SaveButton pending={save.pending}>保存 Sitemap 设置</SaveButton>
    </form>
  );
}

export function SeoCrawlSettingsForm({ settings }: { settings: SeoSettings }) {
  const save = useSectionSave("抓取与索引规则已保存。");

  return (
    <form
      className="space-y-5 border-t p-5"
      onSubmit={(event) => {
        event.preventDefault();
        save.submit(saveSeoCrawlSettings, new FormData(event.currentTarget));
      }}
    >
      <AdminToast type={save.feedback?.type} message={save.feedback?.message} />
      <div className="grid gap-3 md:grid-cols-2">
        <CheckboxField name="robotsEnabled" title="启用 robots.txt 自动生成" defaultChecked={settings.robots.enabled} />
        <CheckboxField name="includeSitemap" title="在 robots.txt 中声明 Sitemap" defaultChecked={settings.robots.includeSitemap} />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="禁止抓取路径（每行一个）">
          <textarea name="disallowPaths" defaultValue={joinPathList(settings.robots.disallowPaths)} className={textareaClass} />
        </Field>
        <Field label="允许抓取路径（每行一个）">
          <textarea name="allowPaths" defaultValue={joinPathList(settings.robots.allowPaths)} className={textareaClass} />
        </Field>
        <Field label="默认 noindex 路径（每行一个）">
          <textarea name="noindexPaths" defaultValue={joinPathList(settings.noindex.paths)} className={textareaClass} />
        </Field>
        <Field label="额外 noindex 路径（每行一个）">
          <textarea name="extraNoindexPaths" defaultValue={joinPathList(settings.noindex.extraPaths)} className={textareaClass} />
        </Field>
      </div>
      <SaveButton pending={save.pending}>保存抓取与索引规则</SaveButton>
    </form>
  );
}
