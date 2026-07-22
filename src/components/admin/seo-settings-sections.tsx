"use client";

import { useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import {
  saveSeoCoreSettings,
  saveSeoCrawlSettings,
  saveSeoSitemapSettings
} from "@/lib/seo/seo-settings-actions";
import { joinPathList, type SeoSettings } from "@/lib/seo/seo-settings";

const inputClass = "h-10 w-full rounded-md border bg-background px-3 text-sm";
const textareaClass = "min-h-32 w-full rounded-md border bg-background px-3 py-2 text-sm";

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

function useSectionSave(successMessage: string) {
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
            message: result.error === "invalid_site_url" ? "站点主域名必须是有效的 http:// 或 https:// 地址。" : "保存失败，请稍后重试。"
          });
          return;
        }
        setFeedback({ type: "success", message: successMessage });
      } catch {
        setFeedback({ type: "error", message: "保存失败，请稍后重试。" });
      }
    });
  }

  return { pending, feedback, submit };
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
      </div>
      <Field label="刷新间隔（秒）" hint="保留用于动态 Sitemap 的缓存策略。">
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
