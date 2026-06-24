"use client";

import { useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import { updateAboutPageSettings } from "@/lib/settings/about-settings-actions";
import type { AboutPageSettings } from "@/lib/settings/about-settings";

const inputClass = "h-10 w-full rounded-md border bg-background px-3";
const textareaClass = "w-full rounded-md border bg-background px-3 py-2";

function Section({ title, description, children, open = false }: { title: string; description: string; children: React.ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group rounded-md border bg-card">
      <summary className="cursor-pointer list-none px-4 py-4 marker:hidden">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-semibold">{title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          </div>
          <span className="text-lg text-muted-foreground transition-transform group-open:rotate-45">+</span>
        </div>
      </summary>
      <div className="space-y-4 border-t p-4">{children}</div>
    </details>
  );
}

function Toggle({ name, label, checked }: { name: string; label: string; checked: boolean }) {
  return (
    <label className="flex items-center gap-3 rounded-md border bg-muted/30 p-3 text-sm">
      <input type="checkbox" name={name} value="true" defaultChecked={checked} className="h-4 w-4" />
      <span className="font-medium">{label}</span>
    </label>
  );
}

function Field({ label, name, value, placeholder, maxLength = 240 }: { label: string; name: string; value: string; placeholder?: string; maxLength?: number }) {
  return (
    <label className="block space-y-2 text-sm">
      <span className="font-medium">{label}</span>
      <input name={name} defaultValue={value} placeholder={placeholder} maxLength={maxLength} className={inputClass} />
    </label>
  );
}

function Textarea({ label, name, value, rows = 4, maxLength = 1000 }: { label: string; name: string; value: string; rows?: number; maxLength?: number }) {
  return (
    <label className="block space-y-2 text-sm">
      <span className="font-medium">{label}</span>
      <textarea name={name} defaultValue={value} rows={rows} maxLength={maxLength} className={textareaClass} />
    </label>
  );
}

export function AboutPageSettingsForm({ settings }: { settings: AboutPageSettings }) {
  const [pending, startTransition] = useTransition();
  const [toast, setToast] = useState<{ id: number; type: "success" | "error"; message: string } | null>(null);
  const advantageItems = Array.from({ length: 6 }, (_, index) => settings.advantages.items[index] ?? { title: "", description: "", icon: "" });
  const statItems = Array.from({ length: 6 }, (_, index) => settings.stats.items[index] ?? { value: "", label: "" });
  const galleryItems = Array.from({ length: 6 }, (_, index) => settings.gallery.items[index] ?? { imageUrl: "", imageAlt: "", title: "" });

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        setToast(null);
        startTransition(async () => {
          try {
            const result = await updateAboutPageSettings(formData);
            setToast({
              id: Date.now(),
              type: result.ok ? "success" : "error",
              message: result.message
            });
          } catch {
            setToast({ id: Date.now(), type: "error", message: "保存失敗，請稍後再試。" });
          }
        });
      }}
    >
      {toast ? <AdminToast key={toast.id} type={toast.type} message={toast.message} /> : null}

      <Section title="頁面 SEO" description="設定 About Us 的搜尋結果標題與摘要。" open>
        <Field label="SEO Title" name="seoTitle" value={settings.seo.title} maxLength={180} />
        <Textarea label="SEO Description" name="seoDescription" value={settings.seo.description} rows={3} maxLength={500} />
      </Section>

      <Section title="頂部 Hero" description="頁面第一屏的標題、說明與可選圖片。" open>
        <Toggle name="heroEnabled" label="顯示 Hero" checked={settings.hero.enabled} />
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Eyebrow" name="heroEyebrow" value={settings.hero.eyebrow} />
          <Field label="Title" name="heroTitle" value={settings.hero.title} />
        </div>
        <Textarea label="Description" name="heroDescription" value={settings.hero.description} />
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Image URL" name="heroImageUrl" value={settings.hero.imageUrl} placeholder="/uploads/... 或 https://..." maxLength={1000} />
          <Field label="Image ALT" name="heroImageAlt" value={settings.hero.imageAlt} />
        </div>
      </Section>

      <Section title="公司介紹" description="公司簡介與可選的左右圖片布局。">
        <Toggle name="introEnabled" label="顯示公司介紹" checked={settings.intro.enabled} />
        <Field label="Title" name="introTitle" value={settings.intro.title} />
        <Textarea label="Content" name="introContent" value={settings.intro.content} rows={8} maxLength={10000} />
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Image URL" name="introImageUrl" value={settings.intro.imageUrl} placeholder="/uploads/... 或 https://..." maxLength={1000} />
          <Field label="Image ALT" name="introImageAlt" value={settings.intro.imageAlt} />
        </div>
        <label className="block space-y-2 text-sm">
          <span className="font-medium">Image Position</span>
          <select name="introImagePosition" defaultValue={settings.intro.imagePosition} className={inputClass}>
            <option value="left">Left</option>
            <option value="right">Right</option>
          </select>
        </label>
      </Section>

      <Section title="使命 / 願景 / 價值觀" description="固定三欄內容，空欄位不會在前台產生空卡片。">
        <Toggle name="missionVisionEnabled" label="顯示使命、願景與價值觀" checked={settings.missionVision.enabled} />
        {(["mission", "vision", "values"] as const).map((key) => (
          <div key={key} className="grid gap-4 rounded-md border p-3 md:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)]">
            <Field label={`${key} Title`} name={`${key}Title`} value={settings.missionVision[`${key}Title`]} />
            <Textarea label={`${key} Description`} name={`${key}Description`} value={settings.missionVision[`${key}Description`]} rows={3} />
          </div>
        ))}
      </Section>

      <Section title="為什麼選擇我們" description="最多 6 張優勢卡片；Icon 可填 Emoji 或簡短文字。">
        <Toggle name="advantagesEnabled" label="顯示優勢區塊" checked={settings.advantages.enabled} />
        <Field label="Section Title" name="advantagesTitle" value={settings.advantages.title} />
        <Textarea label="Section Description" name="advantagesDescription" value={settings.advantages.description} />
        <div className="grid gap-4 xl:grid-cols-2">
          {advantageItems.map((item, index) => (
            <div key={index} className="space-y-3 rounded-md border p-3">
              <p className="text-sm font-semibold">優勢 {index + 1}</p>
              <Field label="Title" name={`advantageTitle_${index}`} value={item.title} />
              <Textarea label="Description" name={`advantageDescription_${index}`} value={item.description} rows={3} />
              <Field label="Icon / Emoji" name={`advantageIcon_${index}`} value={item.icon} maxLength={40} />
            </div>
          ))}
        </div>
      </Section>

      <Section title="公司數據" description="最多 6 組數據，例如年資、市場或產品數量。">
        <Toggle name="statsEnabled" label="顯示公司數據" checked={settings.stats.enabled} />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {statItems.map((item, index) => (
            <div key={index} className="space-y-3 rounded-md border p-3">
              <Field label={`Value ${index + 1}`} name={`statValue_${index}`} value={item.value} maxLength={80} />
              <Field label="Label" name={`statLabel_${index}`} value={item.label} />
            </div>
          ))}
        </div>
      </Section>

      <Section title="圖片展示" description="最多 6 張圖片；URL 留空的項目不會渲染。">
        <Toggle name="galleryEnabled" label="顯示圖片展示" checked={settings.gallery.enabled} />
        <Field label="Section Title" name="galleryTitle" value={settings.gallery.title} />
        <Textarea label="Section Description" name="galleryDescription" value={settings.gallery.description} />
        <div className="grid gap-4 xl:grid-cols-2">
          {galleryItems.map((item, index) => (
            <div key={index} className="space-y-3 rounded-md border p-3">
              <p className="text-sm font-semibold">圖片 {index + 1}</p>
              <Field label="Image URL" name={`galleryImageUrl_${index}`} value={item.imageUrl} placeholder="/uploads/... 或 https://..." maxLength={1000} />
              <Field label="Image ALT" name={`galleryImageAlt_${index}`} value={item.imageAlt} />
              <Field label="Title" name={`galleryTitle_${index}`} value={item.title} />
            </div>
          ))}
        </div>
      </Section>

      <Section title="底部聯繫 CTA" description="引導訪客前往聯繫頁或其它站內/外連結。">
        <Toggle name="ctaEnabled" label="顯示 CTA" checked={settings.cta.enabled} />
        <Field label="Title" name="ctaTitle" value={settings.cta.title} />
        <Textarea label="Description" name="ctaDescription" value={settings.cta.description} />
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Button Text" name="ctaButtonText" value={settings.cta.buttonText} maxLength={120} />
          <Field label="Button URL" name="ctaButtonUrl" value={settings.cta.buttonUrl} placeholder="/contact-us" maxLength={1000} />
        </div>
      </Section>

      <div className="sticky bottom-4 flex justify-end rounded-md border bg-background/95 p-3 shadow-sm backdrop-blur">
        <Button type="submit" disabled={pending}>
          {pending ? "保存中..." : "保存 About Us 設定"}
        </Button>
      </div>
    </form>
  );
}
