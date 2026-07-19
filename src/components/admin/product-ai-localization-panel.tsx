"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import { routing, type Locale } from "@/i18n/routing";
import { generateProductLocalizationDraft } from "@/lib/admin/product-ai-localization-actions";
import type { ProductLocalizationDraft } from "@/lib/ai/deepseek-product-localization";
import type {
  ProductAiApplyOptions,
  ProductLocalizedContentValue
} from "@/lib/admin/product-ai-draft-apply";

export type { ProductAiApplyOptions, ProductLocalizedContentValue } from "@/lib/admin/product-ai-draft-apply";

const localeLabels: Record<Locale, string> = {
  zh: "中文",
  en: "English",
  es: "Español",
  fr: "Français",
  ru: "Русский",
  ar: "العربية"
};

function localeValue(values: Record<Locale, ProductLocalizedContentValue>, locale: Locale) {
  return values[locale] ?? {
    name: "", shortDescription: "", description: "", slug: "", seoTitle: "",
    metaDescription: "", focusKeyword: "", seoTags: ""
  };
}

export function pickDefaultProductSourceLocale(values: Record<Locale, ProductLocalizedContentValue>) {
  const firstWithName = routing.locales.find((locale) => localeValue(values, locale).name.trim());
  return firstWithName ?? "en";
}

export function ProductAiLocalizationPanel({
  values,
  productType,
  onApply,
  saveRevision = 0
}: {
  values: Record<Locale, ProductLocalizedContentValue>;
  productType: string;
  onApply: (draft: ProductLocalizationDraft, options: ProductAiApplyOptions) => void;
  saveRevision?: number;
}) {
  const defaultSourceLocale = useMemo(() => pickDefaultProductSourceLocale(values), [values]);
  const [sourceLocale, setSourceLocale] = useState<Locale>(defaultSourceLocale);
  const [overwriteContent, setOverwriteContent] = useState(false);
  const [overwriteSeo, setOverwriteSeo] = useState(false);
  const [draft, setDraft] = useState<ProductLocalizationDraft | null>(null);
  const [applicationStatus, setApplicationStatus] = useState<"idle" | "applied" | "saved">("idle");
  const [toast, setToast] = useState<{ id: number; type: "success" | "error"; message: string } | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const handledSaveRevisionRef = useRef(saveRevision);
  const source = localeValue(values, sourceLocale);

  useEffect(() => {
    setSourceLocale((current) => {
      if (localeValue(values, current).name.trim()) return current;
      return defaultSourceLocale;
    });
  }, [defaultSourceLocale, values]);

  useEffect(() => {
    if (saveRevision > handledSaveRevisionRef.current && applicationStatus === "applied") {
      setApplicationStatus("saved");
      setMessage({ type: "success", text: "AI 已应用字段已随产品修改保存。" });
    }
    handledSaveRevisionRef.current = saveRevision;
  }, [applicationStatus, saveRevision]);

  function showToast(type: "success" | "error", message: string) {
    setToast({ id: Date.now(), type, message });
  }

  function generate() {
    setMessage(null);
    setDraft(null);
    setApplicationStatus("idle");

    if (!source.name.trim()) {
      const text = "请先选择或填写有产品标题的源语言。";
      setMessage({ type: "error", text });
      showToast("error", text);
      return;
    }

    const formData = new FormData();
    formData.set("sourceLocale", sourceLocale);
    formData.set("productType", productType);
    formData.set("sourceName", source.name);
    formData.set("sourceShortDescription", source.shortDescription);
    formData.set("sourceDescription", source.description);

    startTransition(async () => {
      const result = await generateProductLocalizationDraft(formData);
      if (!result.ok || !result.draft) {
        const text = result.error || "AI 产品本地化草稿生成失败，请稍后再试。";
        setMessage({ type: "error", text });
        showToast("error", text);
        return;
      }

      setDraft(result.draft);
      const text = "AI 产品多语言草稿已生成，尚未应用到产品表单。";
      setMessage({ type: "success", text });
      showToast("success", text);
    });
  }

  function applyDraft(mode: ProductAiApplyOptions["mode"]) {
    if (!draft) return;
    onApply(draft, { mode, overwriteContent, overwriteSeo });
    setApplicationStatus("applied");
    const scope = mode === "content" ? "产品内容" : mode === "seo" ? "SEO 设置" : "产品内容与 SEO";
    const text = `AI ${scope}已应用到当前表单，尚未保存。请检查后保存产品。`;
    setMessage({ type: "success", text });
    showToast("success", text);
  }

  const messageClass = message?.type === "error"
    ? "border-red-200 bg-red-50 text-red-800"
    : message?.type === "success"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : "border-blue-200 bg-blue-50 text-blue-800";

  return (
    <div className="mb-5 space-y-4 rounded-md border bg-muted/20 p-4">
      {toast ? <AdminToast key={toast.id} type={toast.type} message={toast.message} /> : null}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">AI 生成产品多语言草稿</h3>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            使用现有 DeepSeek AI 设置，从当前源语言生成 6 种语言的产品内容、ASCII Slug 与本地化 SEO。AI 只填当前表单，不会自动保存到数据库。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="flex items-center gap-2 rounded-md border bg-background px-3 py-2 text-xs text-muted-foreground">
            <input type="checkbox" checked={overwriteContent} onChange={(event) => setOverwriteContent(event.target.checked)} />
            允许覆盖已有产品内容
          </label>
          <label className="flex items-center gap-2 rounded-md border bg-background px-3 py-2 text-xs text-muted-foreground">
            <input type="checkbox" checked={overwriteSeo} onChange={(event) => setOverwriteSeo(event.target.checked)} />
            允许覆盖已有 SEO 设置
          </label>
        </div>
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
        <div className="space-y-2 text-sm">
          <span className="font-medium">当前源内容</span>
          <div className="rounded-md border bg-background px-3 py-2">
            <p className="font-medium">{source.name || "该语言标题为空"}</p>
            <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
              {source.shortDescription || source.description || "建议先填写标题和至少一段产品说明，生成效果会更稳定。"}
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={generate} disabled={pending}>
          {pending ? "生成中..." : "生成产品多语言草稿"}
        </Button>
        {draft ? <>
          <Button type="button" variant="outline" onClick={() => applyDraft("content")}>应用产品内容</Button>
          <Button type="button" variant="outline" onClick={() => applyDraft("seo")}>应用 SEO 设置</Button>
          <Button type="button" variant="outline" onClick={() => applyDraft("all")}>全部应用</Button>
        </> : null}
        <span className="text-xs text-muted-foreground">应用后不会自动保存，请检查后使用顶部固定操作栏保存产品。</span>
      </div>

      {message ? (
        <div className={`rounded-md border px-3 py-2 text-sm ${messageClass}`} role={message.type === "error" ? "alert" : "status"}>
          {message.text}
        </div>
      ) : null}

      {draft ? (
        <div className="space-y-4 rounded-md border bg-background p-3">
          <div className="grid gap-2 text-sm md:grid-cols-[150px_1fr]">
            <span className="font-medium text-muted-foreground">应用状态</span>
            <span className="text-xs text-muted-foreground">
              {applicationStatus === "applied"
                ? "已应用到表单，尚未保存。"
                : applicationStatus === "saved"
                  ? "已应用并随产品修改保存。"
                  : "尚未应用。可分别应用产品内容或每种语言的 Slug / SEO；图片 ALT 仍只展示建议。"}
            </span>
          </div>

          <div className="overflow-x-auto rounded-md border">
            <table className="w-full min-w-[1200px] text-left text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-3 py-2 font-medium">语言</th>
                  <th className="px-3 py-2 font-medium">标题</th>
                  <th className="px-3 py-2 font-medium">Slug</th>
                  <th className="px-3 py-2 font-medium">SEO Title</th>
                  <th className="px-3 py-2 font-medium">Focus Keyword</th>
                  <th className="px-3 py-2 font-medium">Meta Description</th>
                </tr>
              </thead>
              <tbody>
                {draft.translations.map((item) => (
                  <tr key={item.locale} className="border-t align-top">
                    <td className="whitespace-nowrap px-3 py-2">{localeLabels[item.locale]}</td>
                    <td className="px-3 py-2 font-medium">{item.name}</td>
                    <td className="px-3 py-2"><code className="break-all text-xs">{item.slug}</code></td>
                    <td className="px-3 py-2 text-muted-foreground">{item.seoTitle || "—"}</td>
                    <td className="px-3 py-2 text-muted-foreground">{item.focusKeyword || "—"}</td>
                    <td className="px-3 py-2 text-muted-foreground"><span className="line-clamp-3">{item.metaDescription || "—"}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid gap-3 lg:grid-cols-2">
            <div className="rounded-md border p-3">
              <h4 className="text-sm font-semibold">SEO Tags 建议</h4>
              <div className="mt-3 space-y-2 text-xs">
                {draft.translations.map((item) => <p key={item.locale} className="rounded-md bg-muted/30 p-2"><span className="font-medium">{localeLabels[item.locale]}：</span><span className="text-muted-foreground">{item.seoTags.join(", ") || "—"}</span></p>)}
              </div>
            </div>
            <div className="rounded-md border p-3">
              <h4 className="text-sm font-semibold">图片 ALT 建议（仅展示，不自动应用）</h4>
              <div className="mt-3 space-y-2 text-xs">
                {draft.imageAltSuggestions.map((item) => (
                  <p key={item.locale} className="rounded-md bg-muted/30 p-2">
                    <span className="font-medium">{localeLabels[item.locale]}：</span>
                    <span className="text-muted-foreground">{item.alt}</span>
                  </p>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
