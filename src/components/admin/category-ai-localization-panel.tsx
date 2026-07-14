"use client";

import { useRef, useState, useTransition } from "react";
import { routing, type Locale } from "@/i18n/routing";
import { generateCategoryLocalizationDraft } from "@/lib/admin/category-ai-localization-actions";
import type { CategoryLocalizationDraft } from "@/lib/ai/deepseek-category-localization";
import { Button } from "@/components/ui/button";

const localeLabels: Record<Locale, string> = {
  zh: "中文",
  en: "English",
  es: "Español",
  fr: "Français",
  ru: "Русский",
  ar: "العربية"
};

function dispatchFieldUpdate(field: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, value: string) {
  field.value = value;
  field.dispatchEvent(new Event("input", { bubbles: true }));
  field.dispatchEvent(new Event("change", { bubbles: true }));
}

export function CategoryAiLocalizationPanel() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [sourceLocale, setSourceLocale] = useState<Locale>("zh");
  const [sourceName, setSourceName] = useState("");
  const [sourceDescription, setSourceDescription] = useState("");
  const [generateSlug, setGenerateSlug] = useState(true);
  const [draft, setDraft] = useState<CategoryLocalizationDraft | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function generate() {
    setMessage(null);
    setDraft(null);

    if (!sourceName.trim()) {
      setMessage({ type: "error", text: "请先填写源分类名称。" });
      return;
    }

    const formData = new FormData();
    formData.set("sourceLocale", sourceLocale);
    formData.set("sourceName", sourceName);
    formData.set("sourceDescription", sourceDescription);
    formData.set("generateSlug", generateSlug ? "true" : "false");

    startTransition(async () => {
      const result = await generateCategoryLocalizationDraft(formData);
      if (!result.ok || !result.draft) {
        setMessage({ type: "error", text: result.error || "AI 生成失败，请稍后再试。" });
        return;
      }

      setDraft(result.draft);
      setMessage({ type: "success", text: "AI 多语言分类草稿已生成，请预览后再应用到当前表单。" });
    });
  }

  function applyDraft() {
    if (!draft) return;

    const form = rootRef.current?.closest("form") ?? document;
    const english = draft.translations.find((item) => item.locale === "en");

    if (english) {
      const nameField = form.querySelector<HTMLInputElement>('[name="name"]');
      const descriptionField = form.querySelector<HTMLTextAreaElement>('[name="description"]');
      if (nameField) dispatchFieldUpdate(nameField, english.name);
      if (descriptionField) dispatchFieldUpdate(descriptionField, english.description);
    }

    const slugField = form.querySelector<HTMLInputElement>('[name="slug"]');
    if (slugField) dispatchFieldUpdate(slugField, draft.slug);

    for (const translation of draft.translations) {
      if (translation.locale === "en") continue;
      const nameField = form.querySelector<HTMLInputElement>(`[name="translation_${translation.locale}_name"]`);
      const descriptionField = form.querySelector<HTMLTextAreaElement>(`[name="translation_${translation.locale}_description"]`);
      if (nameField) dispatchFieldUpdate(nameField, translation.name);
      if (descriptionField) dispatchFieldUpdate(descriptionField, translation.description);
    }

    setMessage({ type: "success", text: "AI 草稿已应用到当前表单。请点击「储存」后才会真正保存分类。" });
  }

  const messageClass = message?.type === "error"
    ? "border-red-200 bg-red-50 text-red-800"
    : message?.type === "success"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : "border-blue-200 bg-blue-50 text-blue-800";

  return (
    <div ref={rootRef} className="space-y-4 rounded-md border bg-muted/20 p-4 md:col-span-2">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">AI 生成多语言分类</h3>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            先用 DeepSeek 生成预览草稿；应用后只会填入当前表单，不会自动保存。
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={generateSlug}
            onChange={(event) => setGenerateSlug(event.target.checked)}
          />
          生成全局 slug
        </label>
      </div>

      <div className="grid gap-3 md:grid-cols-[180px_1fr]">
        <label className="space-y-2 text-sm">
          <span className="font-medium">源语言</span>
          <select
            value={sourceLocale}
            onChange={(event) => setSourceLocale(event.target.value as Locale)}
            className="h-10 w-full rounded-md border bg-background px-3"
          >
            {routing.locales.map((locale) => (
              <option key={locale} value={locale}>{localeLabels[locale]}</option>
            ))}
          </select>
        </label>
        <label className="space-y-2 text-sm">
          <span className="font-medium">源分类名称</span>
          <input
            value={sourceName}
            onChange={(event) => setSourceName(event.target.value)}
            placeholder="例如：工业遥控器"
            className="h-10 w-full rounded-md border bg-background px-3"
          />
        </label>
      </div>

      <label className="block space-y-2 text-sm">
        <span className="font-medium">源分类描述（可选）</span>
        <textarea
          value={sourceDescription}
          onChange={(event) => setSourceDescription(event.target.value)}
          placeholder="可填写分类用途、产品范围或目标客户，AI 会据此生成更自然的多语言描述。"
          className="min-h-20 w-full rounded-md border bg-background px-3 py-2"
        />
      </label>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={generate} disabled={pending}>
          {pending ? "生成中..." : "生成多语言草稿"}
        </Button>
        {draft ? (
          <Button type="button" variant="outline" onClick={applyDraft}>
            应用到表单
          </Button>
        ) : null}
        <span className="text-xs text-muted-foreground">应用后仍需点击下方「储存」才会写入数据库。</span>
      </div>

      {message ? (
        <div className={`rounded-md border px-3 py-2 text-sm ${messageClass}`} role={message.type === "error" ? "alert" : "status"}>
          {message.text}
        </div>
      ) : null}

      {draft ? (
        <div className="space-y-3 rounded-md border bg-background p-3">
          <div className="grid gap-2 text-sm md:grid-cols-[140px_1fr]">
            <span className="font-medium text-muted-foreground">全局 slug</span>
            <code className="break-all rounded bg-muted px-2 py-1 text-xs">{draft.slug}</code>
          </div>
          <div className="overflow-x-auto rounded-md border">
            <table className="min-w-[720px] w-full text-left text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-3 py-2 font-medium">语言</th>
                  <th className="px-3 py-2 font-medium">名称</th>
                  <th className="px-3 py-2 font-medium">描述</th>
                </tr>
              </thead>
              <tbody>
                {draft.translations.map((item) => (
                  <tr key={item.locale} className="border-t align-top">
                    <td className="whitespace-nowrap px-3 py-2">{localeLabels[item.locale]}</td>
                    <td className="px-3 py-2 font-medium">{item.name}</td>
                    <td className="px-3 py-2 text-muted-foreground">{item.description || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}
