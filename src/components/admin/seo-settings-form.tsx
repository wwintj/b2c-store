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
            ? "SEO 設置已保存。"
            : status === "error"
              ? message || "保存失敗，請稍後再試。"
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
              setMessage(result.error === "invalid_site_url" ? "請輸入有效的站點 URL，例如 https://example.com" : "保存失敗，請稍後再試。");
              setStatus("error");
              return;
            }
            setStatus("success");
          });
        }}
      >
        <section className="space-y-4 rounded-xl border bg-card p-5">
          <h2 className="text-xl font-semibold">基礎 SEO 設置</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <CheckboxField name="enabled" title="啟用 SEO 設置" defaultChecked={settings.enabled} />
            <CheckboxField name="indexingEnabled" title="允許搜索引擎收錄" defaultChecked={settings.indexingEnabled} />
            <Field label="站點主域名 / Site URL" hint="保存時會自動移除末尾斜線。">
              <input name="siteUrl" required defaultValue={settings.siteUrl} className={inputClass} placeholder="https://ssrchina.com" />
            </Field>
            <Field label="默認 Open Graph 圖片 URL">
              <input name="defaultOgImage" defaultValue={settings.defaultOgImage} className={inputClass} placeholder="/uploads/..." />
            </Field>
            <Field label="默認 SEO Title">
              <input name="defaultTitle" defaultValue={settings.defaultTitle} className={inputClass} />
            </Field>
            <Field label="默認 SEO Description">
              <input name="defaultDescription" defaultValue={settings.defaultDescription} className={inputClass} />
            </Field>
          </div>
        </section>

        <section className="space-y-4 rounded-xl border bg-card p-5">
          <h2 className="text-xl font-semibold">Sitemap 設置</h2>
          <p className="text-sm text-muted-foreground">當前 sitemap 地址：{sitemapUrl}</p>
          <p className="text-sm text-muted-foreground">
            多語言 SEO 會根據目前啟用語言自動生成 hreflang 和多語言 sitemap。更換域名時，只需要修改 Site URL。
          </p>
          <p className="text-sm text-muted-foreground">多語言 sitemap 地址：{sitemapUrl}</p>
          <div className="grid gap-3 md:grid-cols-2">
            <CheckboxField name="sitemapEnabled" title="啟用 sitemap" defaultChecked={settings.sitemap.enabled} />
            <CheckboxField name="includeHome" title="包含首頁" defaultChecked={settings.sitemap.includeHome} />
            <CheckboxField name="includeProducts" title="包含產品列表頁" defaultChecked={settings.sitemap.includeProducts} />
            <CheckboxField name="includeProductDetails" title="包含產品詳情頁" defaultChecked={settings.sitemap.includeProductDetails} />
            <CheckboxField name="includeBlog" title="包含 Blog 列表頁" defaultChecked={settings.sitemap.includeBlog} />
            <CheckboxField name="includeBlogPosts" title="包含 Blog 詳情頁" defaultChecked={settings.sitemap.includeBlogPosts} />
            <CheckboxField name="includeAbout" title="包含關於我們" defaultChecked={settings.sitemap.includeAbout} />
            <CheckboxField name="includeContact" title="包含聯絡我們" defaultChecked={settings.sitemap.includeContact} />
          </div>
          <Field label="sitemap 刷新間隔（秒）" hint="Next.js 動態 sitemap 會按請求生成；此值作為配置保留，便於後續緩存策略。">
            <input name="revalidateSeconds" type="number" min="60" defaultValue={settings.sitemap.revalidateSeconds} className={inputClass} />
          </Field>
        </section>

        <section className="space-y-4 rounded-xl border bg-card p-5">
          <h2 className="text-xl font-semibold">Robots 設置</h2>
          <p className="text-sm text-muted-foreground">當前 robots 地址：{robotsUrl}</p>
          <div className="grid gap-3 md:grid-cols-2">
            <CheckboxField name="robotsEnabled" title="啟用 robots.txt 自動生成" defaultChecked={settings.robots.enabled} />
            <CheckboxField name="includeSitemap" title="在 robots 中聲明 sitemap" defaultChecked={settings.robots.includeSitemap} />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="禁止抓取路徑（每行一個）">
              <textarea name="disallowPaths" defaultValue={joinPathList(settings.robots.disallowPaths)} className={textareaClass} />
            </Field>
            <Field label="允許抓取路徑（每行一個）">
              <textarea name="allowPaths" defaultValue={joinPathList(settings.robots.allowPaths)} className={textareaClass} />
            </Field>
          </div>
        </section>

        <section className="space-y-4 rounded-xl border bg-card p-5">
          <h2 className="text-xl font-semibold">Noindex 設置</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="默認 noindex 路徑（每行一個）">
              <textarea name="noindexPaths" defaultValue={joinPathList(settings.noindex.paths)} className={textareaClass} />
            </Field>
            <Field label="額外 noindex 路徑（每行一個）">
              <textarea name="extraNoindexPaths" defaultValue={joinPathList(settings.noindex.extraPaths)} className={textareaClass} />
            </Field>
          </div>
        </section>

        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-10 items-center rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? "保存中..." : "保存 SEO 設置"}
        </button>
      </form>
    </div>
  );
}
