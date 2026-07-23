"use client";

import { useTransition, useState } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { saveSeoSettings } from "@/lib/seo/seo-settings-actions";
import { joinPathList, type SeoSettings } from "@/lib/seo/seo-settings";

type Status = "idle" | "success" | "error";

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
      <input type="checkbox" name={name} value="true" defaultChecked={defaultChecked} className="mt-1 h-4 w-4" />
      <span>
        <span className="block font-medium">{title}</span>
        {description ? <span className="mt-1 block text-muted-foreground">{description}</span> : null}
      </span>
    </label>
  );
}

function Field({
  label,
  children,
  hint
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <label className="block space-y-2 text-sm">
      <span className="font-medium">{label}</span>
      {children}
      {hint ? <span className="block text-xs text-muted-foreground">{hint}</span> : null}
    </label>
  );
}

const inputClass = "h-10 w-full rounded-md border bg-background px-3";
const textareaClass = "min-h-32 w-full rounded-md border bg-background px-3 py-2 font-mono text-sm";

export function SeoSettingsForm({ settings }: { settings: SeoSettings }) {
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const sitemapUrl = `${settings.siteUrl}/sitemap.xml`;
  const robotsUrl = `${settings.siteUrl}/robots.txt`;

  return (
    <div className="space-y-6">
      <AdminToast
        type={status === "error" ? "error" : "success"}
        message={
          status === "success"
            ? "SEO 设置已保存。"
            : status === "error"
              ? message || "保存失败，请稍后再试。"
              : ""
        }
      />
      <form
        className="space-y-6"
        onSubmit={(event) => {
          event.preventDefault();
          const formData = new FormData(event.currentTarget);
          setStatus("idle");
          startTransition(async () => {
            const result = await saveSeoSettings(formData);
            if (!result.ok) {
              setMessage(result.error === "invalid_site_url" ? "请输入有效的站点 URL，例如 https://example.com" : "保存失败，请稍后再试。");
              setStatus("error");
              return;
            }
            setStatus("success");
          });
        }}
      >
        <section className="space-y-4 rounded-xl border bg-card p-5">
          <h2 className="text-xl font-semibold">基础 SEO 设置</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <CheckboxField name="enabled" title="启用 SEO 设置" defaultChecked={settings.enabled} />
            <CheckboxField name="indexingEnabled" title="允许搜索引擎收录" defaultChecked={settings.indexingEnabled} />
            <Field label="站点主域名 / Site URL" hint="保存时会自动移除末尾斜线。">
              <input name="siteUrl" required defaultValue={settings.siteUrl} className={inputClass} placeholder="https://example.com" />
            </Field>
            <Field label="默认 Open Graph 图片 URL">
              <input name="defaultOgImage" defaultValue={settings.defaultOgImage} className={inputClass} placeholder="/uploads/..." />
            </Field>
            <Field label="默认 SEO Title">
              <input name="defaultTitle" defaultValue={settings.defaultTitle} className={inputClass} />
            </Field>
            <Field label="默认 SEO Description">
              <input name="defaultDescription" defaultValue={settings.defaultDescription} className={inputClass} />
            </Field>
          </div>
        </section>

        <section className="space-y-4 rounded-xl border bg-card p-5">
          <h2 className="text-xl font-semibold">Sitemap 设置</h2>
          <p className="text-sm text-muted-foreground">当前 sitemap 地址：{sitemapUrl}</p>
          <p className="text-sm text-muted-foreground">
            多语言 SEO 会根据当前启用语言自动生成 hreflang 和多语言 sitemap。更换域名时，只需要修改 Site URL。
          </p>
          <p className="text-sm text-muted-foreground">多語言 sitemap 地址：{sitemapUrl}</p>
          <div className="grid gap-3 md:grid-cols-2">
            <CheckboxField name="sitemapEnabled" title="启用 sitemap" defaultChecked={settings.sitemap.enabled} />
            <CheckboxField name="includeHome" title="包含首页" defaultChecked={settings.sitemap.includeHome} />
            <CheckboxField name="includeProducts" title="包含产品列表页" defaultChecked={settings.sitemap.includeProducts} />
            <CheckboxField name="includeProductDetails" title="包含产品详情页" defaultChecked={settings.sitemap.includeProductDetails} />
            <CheckboxField name="includeBlog" title="包含 Blog 列表页" defaultChecked={settings.sitemap.includeBlog} />
            <CheckboxField name="includeBlogPosts" title="包含 Blog 详情页" defaultChecked={settings.sitemap.includeBlogPosts} />
            <CheckboxField name="includeAbout" title="包含关于我们" defaultChecked={settings.sitemap.includeAbout} />
            <CheckboxField name="includeContact" title="包含联系我们" defaultChecked={settings.sitemap.includeContact} />
          </div>
          <Field label="sitemap 刷新间隔（秒）" hint="Next.js 动态 sitemap 会按请求生成；此值作为配置保留，便于后续缓存策略。">
            <input name="revalidateSeconds" type="number" min="60" defaultValue={settings.sitemap.revalidateSeconds} className={inputClass} />
          </Field>
        </section>

        <section className="space-y-4 rounded-xl border bg-card p-5">
          <h2 className="text-xl font-semibold">Robots 设置</h2>
          <p className="text-sm text-muted-foreground">当前 robots 地址：{robotsUrl}</p>
          <div className="grid gap-3 md:grid-cols-2">
            <CheckboxField name="robotsEnabled" title="启用 robots.txt 自动生成" defaultChecked={settings.robots.enabled} />
            <CheckboxField name="includeSitemap" title="在 robots 中声明 sitemap" defaultChecked={settings.robots.includeSitemap} />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="禁止抓取路径（每行一个）">
              <textarea name="disallowPaths" defaultValue={joinPathList(settings.robots.disallowPaths)} className={textareaClass} />
            </Field>
            <Field label="允许抓取路径（每行一个）">
              <textarea name="allowPaths" defaultValue={joinPathList(settings.robots.allowPaths)} className={textareaClass} />
            </Field>
          </div>
        </section>

        <section className="space-y-4 rounded-xl border bg-card p-5">
          <h2 className="text-xl font-semibold">Noindex 设置</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="默认 noindex 路径（每行一个）">
              <textarea name="noindexPaths" defaultValue={joinPathList(settings.noindex.paths)} className={textareaClass} />
            </Field>
            <Field label="额外 noindex 路径（每行一个）">
              <textarea name="extraNoindexPaths" defaultValue={joinPathList(settings.noindex.extraPaths)} className={textareaClass} />
            </Field>
          </div>
        </section>

        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-10 items-center rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? "保存中..." : "保存 SEO 设置"}
        </button>
      </form>
    </div>
  );
}
