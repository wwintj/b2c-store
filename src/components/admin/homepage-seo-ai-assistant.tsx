"use client";

import Link from "next/link";
import { RefreshCw, Sparkles, X } from "lucide-react";
import { useState } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import { routing, type Locale } from "@/i18n/routing";
import { generateHomepageSeoDraft } from "@/lib/seo/homepage-seo-ai-actions";
import {
  homepageSeoAiFieldLabels,
  homepageSeoAiFields,
  homepageSeoAiSelectionKey,
  toHomepageSeoAiLocales,
  type HomepageSeoAiDraft,
  type HomepageSeoAiField
} from "@/lib/seo/homepage-seo-ai";
import type { HomepageSeoLocaleSettings } from "@/lib/seo/seo-settings";

export type HomepageSeoAiStatus = {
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

type PreviewState = {
  requestId: string;
  mode: "all_locales" | "single_locale";
  targetLocale?: Locale;
  draft: HomepageSeoAiDraft;
  selectedFields: Set<string>;
};

type GenerateMode = PreviewState["mode"];

function draftSelection(
  draft: HomepageSeoAiDraft,
  current: Record<Locale, HomepageSeoLocaleSettings>,
  includeExisting: boolean
) {
  const selected = new Set<string>();
  for (const locale of routing.locales) {
    const localeDraft = draft.locales[locale];
    if (!localeDraft) continue;
    for (const field of homepageSeoAiFields) {
      if (localeDraft[field] && (includeExisting || !current[locale][field].trim())) {
        selected.add(homepageSeoAiSelectionKey(locale, field));
      }
    }
  }
  return selected;
}

function allDraftFields(draft: HomepageSeoAiDraft) {
  const selected = new Set<string>();
  for (const locale of routing.locales) {
    const localeDraft = draft.locales[locale];
    if (!localeDraft) continue;
    for (const field of homepageSeoAiFields) {
      if (localeDraft[field]) selected.add(homepageSeoAiSelectionKey(locale, field));
    }
  }
  return selected;
}

export function HomepageSeoAiAssistant({
  aiStatus,
  values,
  activeLocale,
  onApply
}: {
  aiStatus: HomepageSeoAiStatus;
  values: Record<Locale, HomepageSeoLocaleSettings>;
  activeLocale: Locale;
  onApply: (draft: HomepageSeoAiDraft, selectedFields: ReadonlySet<string>) => void;
}) {
  const initialSourceLocale = routing.locales.find((locale) => (
    values[locale].title.trim() || values[locale].metaDescription.trim()
  )) ?? "zh";
  const [sourceLocale, setSourceLocale] = useState<Locale>(initialSourceLocale);
  const [additionalInstructions, setAdditionalInstructions] = useState("");
  const [fillEmptyOnly, setFillEmptyOnly] = useState(true);
  const [pendingMode, setPendingMode] = useState<GenerateMode | null>(null);
  const [preview, setPreview] = useState<PreviewState | null>(null);
  const [confirmApplyAll, setConfirmApplyAll] = useState(false);
  const [feedback, setFeedback] = useState<{
    id: number;
    type: "success" | "error";
    message: string;
  } | null>(null);
  const aiReady = aiStatus.enabled && aiStatus.hasApiKey;

  async function generate(mode: GenerateMode, targetLocale?: Locale) {
    if (pendingMode || !aiReady) return;
    setPendingMode(mode);
    setFeedback(null);
    const clientRequestId = crypto.randomUUID();
    const formData = new FormData();
    formData.set("mode", mode);
    formData.set("sourceLocale", sourceLocale);
    if (targetLocale) formData.set("targetLocale", targetLocale);
    formData.set("additionalInstructions", additionalInstructions);
    formData.set("currentLocales", JSON.stringify(toHomepageSeoAiLocales(values)));
    formData.set("clientRequestId", clientRequestId);

    try {
      const result = await generateHomepageSeoDraft(formData);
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
        selectedFields: draftSelection(result.draft, values, !fillEmptyOnly)
      });
      setConfirmApplyAll(false);
      setFeedback({
        id: Date.now(),
        type: "success",
        message: `AI 草稿已生成，请预览后选择应用。（请求 ID：${result.requestId}）`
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

  function toggleField(locale: Locale, field: HomepageSeoAiField, checked: boolean) {
    if (!preview) return;
    const key = homepageSeoAiSelectionKey(locale, field);
    setPreview((current) => {
      if (!current) return current;
      const selectedFields = new Set(current.selectedFields);
      if (checked) selectedFields.add(key);
      else selectedFields.delete(key);
      return { ...current, selectedFields };
    });
  }

  const overwriteCount = preview
    ? Array.from(allDraftFields(preview.draft)).filter((key) => {
        const [locale, field] = key.split(":") as [Locale, HomepageSeoAiField];
        return Boolean(values[locale][field].trim());
      }).length
    : 0;

  return (
    <div onChange={(event) => event.stopPropagation()}>
      {feedback ? <AdminToast key={feedback.id} type={feedback.type} message={feedback.message} /> : null}
      <section className="space-y-4 rounded-lg border bg-muted/20 p-4" aria-label="首页 SEO AI 助手">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
              <h3 className="font-semibold">AI 辅助生成与本地化</h3>
            </div>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              使用现有 DeepSeek 设置生成草稿。生成不会保存或覆盖 SEO，必须先预览、应用，再点击“保存首页 SEO”。
            </p>
          </div>
          <p className="shrink-0 rounded-full border bg-background px-3 py-1 text-xs text-muted-foreground">
            {aiStatus.model}
          </p>
        </div>

        {!aiReady ? (
          <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
            <p>
              {!aiStatus.enabled ? "AI 内容生成尚未启用。" : "DeepSeek API Key 尚未配置。"}
              人工编辑和保存首页 SEO 不受影响。
            </p>
            <Link href="/admin/settings/ai-content" className="mt-2 inline-flex font-medium underline underline-offset-4">
              前往“站点配置 → AI 内容生成”完成设置
            </Link>
          </div>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-[180px_minmax(0,1fr)]">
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
            <span className="font-medium">补充要求 / 品牌定位 / 目标客户（选填）</span>
            <textarea
              value={additionalInstructions}
              onChange={(event) => setAdditionalInstructions(event.target.value)}
              maxLength={2000}
              className="min-h-24 w-full rounded-md border bg-background px-3 py-2"
              placeholder="例如：面向外贸企业，突出多语言独立站、SEO 和全球支付能力，语气专业可信。"
            />
            <span className="block text-xs text-muted-foreground">
              临时用于本次生成，不会保存为全局设置。{Array.from(additionalInstructions).length}/2000
            </span>
          </label>
        </div>

        <label className="flex items-start gap-3 rounded-md border bg-background p-3 text-sm">
          <input
            type="checkbox"
            checked={fillEmptyOnly}
            onChange={(event) => setFillEmptyOnly(event.target.checked)}
            className="mt-0.5 h-4 w-4"
          />
          <span>
            <span className="block font-medium">仅填充空白字段</span>
            <span className="mt-1 block text-xs text-muted-foreground">
              默认保护已有人工内容。关闭后，生成预览会预选可替换字段，但仍需明确点击应用。
            </span>
          </span>
        </label>

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <Button
            type="button"
            disabled={!aiReady || Boolean(pendingMode)}
            onClick={() => generate("all_locales")}
          >
            <Sparkles className="me-2 h-4 w-4" aria-hidden="true" />
            {pendingMode === "all_locales" ? "正在生成六语言 SEO..." : "AI 生成全部六语言"}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={!aiReady || Boolean(pendingMode)}
            onClick={() => generate("single_locale", activeLocale)}
          >
            <RefreshCw className={`me-2 h-4 w-4 ${pendingMode === "single_locale" ? "animate-spin" : ""}`} aria-hidden="true" />
            {pendingMode === "single_locale"
              ? `正在优化${localeLabels[activeLocale]} SEO...`
              : `AI 优化当前语言：${localeLabels[activeLocale]}`}
          </Button>
        </div>
      </section>

      {preview ? (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/55 p-3 sm:p-6"
          role="presentation"
          onMouseDown={(event) => {
            if (event.currentTarget === event.target && !pendingMode) setPreview(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="homepage-seo-ai-preview-title"
            className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border bg-background shadow-2xl"
          >
            <header className="flex items-start justify-between gap-4 border-b p-4 sm:p-5">
              <div>
                <h2 id="homepage-seo-ai-preview-title" className="text-xl font-semibold">首页 SEO AI 草稿预览</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  请求 ID：{preview.requestId}。勾选字段只会写入当前表单，不会自动保存数据库。
                </p>
              </div>
              <Button type="button" variant="ghost" size="icon" aria-label="关闭 AI 草稿预览" onClick={() => setPreview(null)}>
                <X className="h-5 w-5" />
              </Button>
            </header>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
              {routing.locales.map((locale) => {
                const localeDraft = preview.draft.locales[locale];
                if (!localeDraft) return null;
                return (
                  <section key={locale} className="overflow-hidden rounded-lg border">
                    <header className="border-b bg-muted/40 px-4 py-3">
                      <h3 className="font-semibold">{localeLabels[locale]}</h3>
                    </header>
                    <div className="divide-y">
                      {homepageSeoAiFields.map((field) => {
                        const currentValue = values[locale][field];
                        const draftValue = localeDraft[field];
                        const selected = preview.selectedFields.has(homepageSeoAiSelectionKey(locale, field));
                        const changed = currentValue.trim() !== draftValue.trim();
                        return (
                          <label key={field} className="grid gap-3 p-4 text-sm lg:grid-cols-[180px_minmax(0,1fr)_minmax(0,1fr)]">
                            <span className="flex items-start gap-3 font-medium">
                              <input
                                type="checkbox"
                                checked={selected}
                                disabled={!draftValue}
                                onChange={(event) => toggleField(locale, field, event.target.checked)}
                                className="mt-0.5 h-4 w-4"
                              />
                              <span>
                                {homepageSeoAiFieldLabels[field]}
                                <span className="mt-1 block text-xs font-normal text-muted-foreground">
                                  {draftValue.length} 字符
                                  {currentValue ? " · 已有内容" : " · 当前为空"}
                                  {changed ? " · 有变化" : " · 无变化"}
                                </span>
                              </span>
                            </span>
                            <span className="min-w-0">
                              <span className="mb-1 block text-xs font-medium text-muted-foreground">当前值</span>
                              <span className="block min-h-16 whitespace-pre-wrap break-words rounded-md border bg-muted/20 p-3">
                                {currentValue || "（空）"}
                              </span>
                            </span>
                            <span className="min-w-0">
                              <span className="mb-1 block text-xs font-medium text-muted-foreground">AI 草稿</span>
                              <span className="block min-h-16 whitespace-pre-wrap break-words rounded-md border border-primary/30 bg-primary/5 p-3">
                                {draftValue || "（空）"}
                              </span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>

            <footer className="space-y-3 border-t bg-muted/20 p-4 sm:p-5">
              {feedback ? (
                <div
                  className={`rounded-md border px-3 py-2 text-sm ${
                    feedback.type === "error"
                      ? "border-red-300 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/30 dark:text-red-100"
                      : "border-green-300 bg-green-50 text-green-900 dark:border-green-900 dark:bg-green-950/30 dark:text-green-100"
                  }`}
                  role={feedback.type === "error" ? "alert" : "status"}
                >
                  {feedback.message}
                </div>
              ) : null}
              {confirmApplyAll ? (
                <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
                  <p className="font-medium">确认替换已有人工内容？</p>
                  <p className="mt-1">应用全部草稿将替换 {overwriteCount} 个已有字段。OG 图片不会改变，最终仍需手动保存。</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button type="button" variant="outline" onClick={() => setConfirmApplyAll(false)}>返回选择</Button>
                    <Button
                      type="button"
                      onClick={() => applySelection(allDraftFields(preview.draft), "AI 全部草稿已应用到表单，尚未保存。")}
                    >
                      确认应用全部
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => applySelection(
                      draftSelection(preview.draft, values, false),
                      "AI 草稿已填充空白字段，尚未保存。"
                    )}
                  >
                    仅填充空白字段
                  </Button>
                  <Button
                    type="button"
                    onClick={() => applySelection(preview.selectedFields, "所选 AI 草稿已应用到表单，尚未保存。")}
                  >
                    应用所选字段（{preview.selectedFields.size}）
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      if (overwriteCount) setConfirmApplyAll(true);
                      else applySelection(allDraftFields(preview.draft), "AI 全部草稿已应用到表单，尚未保存。");
                    }}
                  >
                    应用全部草稿
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={Boolean(pendingMode)}
                    onClick={() => generate(preview.mode, preview.targetLocale)}
                  >
                    {pendingMode ? "重新生成中..." : "重新生成"}
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => setPreview(null)}>取消</Button>
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                页面刷新会丢失未保存的 AI 草稿。应用后请检查文案，再使用现有“保存首页 SEO”按钮写入设置。
              </p>
            </footer>
          </section>
        </div>
      ) : null}
    </div>
  );
}
