"use client";

import Link from "next/link";
import { RefreshCw, Sparkles, X } from "lucide-react";
import { useState } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import { routing, type Locale } from "@/i18n/routing";
import {
  homepageContentFieldLabels,
  homepageContentFields,
  homepageContentGroups,
  homepageContentSelectionKey,
  type HomepageContentField,
  type HomepageContentLocale
} from "@/lib/homepage-content";
import type { HomepageContentAiDraft } from "@/lib/ai/deepseek-homepage-content";
import { generateHomepageContentDraft } from "@/lib/settings/homepage-content-ai-actions";

export type HomepageContentAiStatus = {
  enabled: boolean;
  hasApiKey: boolean;
  model: string;
};

const localeLabels: Record<Locale, string> = {
  zh: "中文",
  en: "English",
  es: "Español",
  fr: "Français",
  ru: "Русский",
  ar: "العربية"
};

type Preview = {
  requestId: string;
  mode: "all_locales" | "single_locale";
  targetLocale?: Locale;
  draft: HomepageContentAiDraft;
  selectedFields: Set<string>;
};

function selectedDraftFields(
  draft: HomepageContentAiDraft,
  values: Record<Locale, HomepageContentLocale>,
  includeExisting: boolean
) {
  const selected = new Set<string>();
  for (const locale of routing.locales) {
    const localizedDraft = draft.locales[locale];
    if (!localizedDraft) continue;
    for (const field of homepageContentFields) {
      if (localizedDraft[field] && (includeExisting || !values[locale][field].trim())) {
        selected.add(homepageContentSelectionKey(locale, field));
      }
    }
  }
  return selected;
}

function allDraftFields(draft: HomepageContentAiDraft) {
  const selected = new Set<string>();
  for (const locale of routing.locales) {
    const localizedDraft = draft.locales[locale];
    if (!localizedDraft) continue;
    for (const field of homepageContentFields) {
      if (localizedDraft[field]) selected.add(homepageContentSelectionKey(locale, field));
    }
  }
  return selected;
}

export function HomepageContentAiAssistant({
  aiStatus,
  values,
  activeLocale,
  onApply
}: {
  aiStatus: HomepageContentAiStatus;
  values: Record<Locale, HomepageContentLocale>;
  activeLocale: Locale;
  onApply: (draft: HomepageContentAiDraft, selectedFields: ReadonlySet<string>) => void;
}) {
  const initialSourceLocale = routing.locales.find((locale) => (
    homepageContentFields.some((field) => values[locale][field].trim())
  )) ?? "zh";
  const [sourceLocale, setSourceLocale] = useState<Locale>(initialSourceLocale);
  const [additionalInstructions, setAdditionalInstructions] = useState("");
  const [fillEmptyOnly, setFillEmptyOnly] = useState(true);
  const [pendingMode, setPendingMode] = useState<"all_locales" | "single_locale" | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [confirmApplyAll, setConfirmApplyAll] = useState(false);
  const [feedback, setFeedback] = useState<{
    id: number;
    type: "success" | "error";
    message: string;
  } | null>(null);
  const aiReady = aiStatus.enabled && aiStatus.hasApiKey;

  async function generate(mode: "all_locales" | "single_locale", targetLocale?: Locale) {
    if (!aiReady || pendingMode) return;
    const clientRequestId = crypto.randomUUID();
    const formData = new FormData();
    formData.set("mode", mode);
    formData.set("sourceLocale", sourceLocale);
    if (targetLocale) formData.set("targetLocale", targetLocale);
    formData.set("additionalInstructions", additionalInstructions);
    formData.set("currentLocales", JSON.stringify(values));
    formData.set("clientRequestId", clientRequestId);
    setPendingMode(mode);
    setFeedback(null);

    try {
      const result = await generateHomepageContentDraft(formData);
      if (!result.ok) {
        setFeedback({
          id: Date.now(),
          type: "error",
          message: `${result.error}（错误码：${result.code}；请求 ID：${result.requestId}）`
        });
        return;
      }
      setPreview({
        requestId: result.requestId,
        mode: result.mode,
        targetLocale,
        draft: result.draft,
        selectedFields: selectedDraftFields(result.draft, values, !fillEmptyOnly)
      });
      setConfirmApplyAll(false);
      setFeedback({
        id: Date.now(),
        type: "success",
        message: `AI 草稿已生成，请预览后应用。（请求 ID：${result.requestId}）`
      });
    } catch {
      setFeedback({
        id: Date.now(),
        type: "error",
        message: `AI 请求失败，请稍后重试。（请求 ID：${clientRequestId}）`
      });
    } finally {
      setPendingMode(null);
    }
  }

  function applySelection(selectedFields: ReadonlySet<string>, message: string) {
    if (!preview || !selectedFields.size) {
      setFeedback({ id: Date.now(), type: "error", message: "没有可应用的 AI 草稿字段。" });
      return;
    }
    onApply(preview.draft, selectedFields);
    setPreview(null);
    setConfirmApplyAll(false);
    setFeedback({ id: Date.now(), type: "success", message });
  }

  function toggleField(locale: Locale, field: HomepageContentField, checked: boolean) {
    setPreview((current) => {
      if (!current) return current;
      const selectedFields = new Set(current.selectedFields);
      const key = homepageContentSelectionKey(locale, field);
      if (checked) selectedFields.add(key);
      else selectedFields.delete(key);
      return { ...current, selectedFields };
    });
  }

  const overwriteCount = preview
    ? Array.from(allDraftFields(preview.draft)).filter((key) => {
        const [locale, field] = key.split(":") as [Locale, HomepageContentField];
        return Boolean(values[locale][field].trim());
      }).length
    : 0;

  return (
    <div onChange={(event) => event.stopPropagation()}>
      {feedback ? <AdminToast key={feedback.id} type={feedback.type} message={feedback.message} /> : null}
      <section className="space-y-4 rounded-xl border bg-muted/20 p-5" aria-label="首页内容 AI 助手">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 className="text-lg font-semibold">AI 辅助生成</h2>
            </div>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              AI 只生成六语言文字草稿，不会修改区块开关、链接或 SEO，也不会直接保存。
            </p>
          </div>
          <span className="shrink-0 rounded-full border bg-background px-3 py-1 text-xs text-muted-foreground">
            {aiStatus.model}
          </span>
        </div>

        {!aiReady ? (
          <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
            <p>{aiStatus.enabled ? "尚未配置 DeepSeek API Key。" : "AI 内容生成尚未启用。"}</p>
            <Link href="/admin/settings/ai-content" className="mt-2 inline-block font-medium underline">
              前往 AI 内容生成设置
            </Link>
          </div>
        ) : (
          <>
            <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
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
                <span className="font-medium">补充要求 / 品牌定位 / 目标客户</span>
                <textarea
                  value={additionalInstructions}
                  onChange={(event) => setAdditionalInstructions(event.target.value)}
                  maxLength={2000}
                  className="min-h-24 w-full rounded-md border bg-background px-3 py-2"
                  placeholder="仅用于本次生成，不会保存为全局设置。"
                />
                <span className="block text-right text-xs text-muted-foreground">
                  {Array.from(additionalInstructions).length}/2000
                </span>
              </label>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={fillEmptyOnly}
                onChange={(event) => setFillEmptyOnly(event.target.checked)}
                className="h-4 w-4"
              />
              仅填充空白字段
            </label>
            <div className="flex flex-wrap gap-2">
              <Button type="button" disabled={Boolean(pendingMode)} onClick={() => generate("all_locales")}>
                {pendingMode === "all_locales" ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                AI 生成全部六语言
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={Boolean(pendingMode)}
                onClick={() => generate("single_locale", activeLocale)}
              >
                {pendingMode === "single_locale" ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : null}
                AI 优化当前语言
              </Button>
            </div>
          </>
        )}
      </section>

      {preview ? (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/55 p-3 sm:p-6" role="dialog" aria-modal="true" aria-label="首页内容 AI 草稿预览">
          <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border bg-card shadow-2xl">
            <header className="flex items-start justify-between gap-4 border-b p-4 sm:p-5">
              <div>
                <h2 className="text-xl font-semibold">AI 草稿预览</h2>
                <p className="mt-1 text-sm text-muted-foreground">请求 ID：{preview.requestId}</p>
              </div>
              <button type="button" className="rounded-md p-2 hover:bg-muted" aria-label="关闭预览" onClick={() => setPreview(null)}>
                <X className="h-5 w-5" />
              </button>
            </header>
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
              {routing.locales.map((locale) => {
                const localizedDraft = preview.draft.locales[locale];
                if (!localizedDraft) return null;
                return (
                  <section key={locale} className="space-y-4" dir={locale === "ar" ? "rtl" : "ltr"}>
                    <h3 className="sticky top-0 z-10 rounded-md border bg-background px-3 py-2 font-semibold">
                      {localeLabels[locale]}
                    </h3>
                    {homepageContentGroups.map((group) => (
                      <div key={group.id} className="space-y-2 rounded-lg border p-3">
                        <h4 className="text-sm font-semibold">{group.label}</h4>
                        {group.fields.map((field) => {
                          const currentValue = values[locale][field];
                          const draftValue = localizedDraft[field];
                          const changed = currentValue.trim() !== draftValue.trim();
                          return (
                            <label key={field} className="grid gap-2 rounded-md bg-muted/20 p-3 text-sm lg:grid-cols-[24px_150px_1fr_1fr]">
                              <input
                                type="checkbox"
                                checked={preview.selectedFields.has(homepageContentSelectionKey(locale, field))}
                                onChange={(event) => toggleField(locale, field, event.target.checked)}
                                className="mt-1 h-4 w-4"
                              />
                              <span>
                                <span className="block font-medium">{homepageContentFieldLabels[field]}</span>
                                <span className="mt-1 block text-xs text-muted-foreground">
                                  {draftValue.length} 字符 · {changed ? "有变化" : "无变化"}
                                </span>
                              </span>
                              <span className="min-w-0 whitespace-pre-wrap break-words rounded-md border bg-background p-2">
                                <span className="mb-1 block text-xs text-muted-foreground">当前值</span>
                                {currentValue || "（空）"}
                              </span>
                              <span className="min-w-0 whitespace-pre-wrap break-words rounded-md border border-primary/30 bg-primary/5 p-2">
                                <span className="mb-1 block text-xs text-muted-foreground">AI 草稿</span>
                                {draftValue || "（空）"}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    ))}
                  </section>
                );
              })}
            </div>
            <footer className="space-y-3 border-t bg-muted/20 p-4">
              {confirmApplyAll ? (
                <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
                  <p className="font-medium">确认替换已有人工内容？</p>
                  <p className="mt-1">应用全部草稿将覆盖 {overwriteCount} 个已有字段，最终仍需点击保存。</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button type="button" variant="outline" onClick={() => setConfirmApplyAll(false)}>返回选择</Button>
                    <Button type="button" onClick={() => applySelection(allDraftFields(preview.draft), "AI 全部草稿已应用，尚未保存。")}>
                      确认应用全部
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" onClick={() => {
                    setPreview((current) => current ? {
                      ...current,
                      selectedFields: selectedDraftFields(current.draft, values, false)
                    } : current);
                  }}>
                    仅填充空白字段
                  </Button>
                  <Button type="button" onClick={() => applySelection(preview.selectedFields, "所选 AI 草稿已应用，尚未保存。")}>
                    应用所选字段（{preview.selectedFields.size}）
                  </Button>
                  <Button type="button" variant="outline" onClick={() => {
                    if (overwriteCount) setConfirmApplyAll(true);
                    else applySelection(allDraftFields(preview.draft), "AI 全部草稿已应用，尚未保存。");
                  }}>
                    应用全部草稿
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={Boolean(pendingMode)}
                    onClick={() => generate(preview.mode, preview.targetLocale)}
                  >
                    {pendingMode ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : null}
                    重新生成
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => setPreview(null)}>取消</Button>
                </div>
              )}
            </footer>
          </div>
        </div>
      ) : null}
    </div>
  );
}
