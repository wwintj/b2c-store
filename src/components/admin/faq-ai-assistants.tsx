"use client";

import { useState, useTransition } from "react";
import { Sparkles } from "lucide-react";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import {
  generateFaqCategoryLocalizationDraft,
  generateFaqLocalizationDraft
} from "@/lib/admin/faq-ai-actions";
import {
  faqFieldLimits,
  faqLocaleLabels,
  faqLocales,
  type FaqCategoryLocaleValue,
  type FaqItemLocaleValue
} from "@/lib/faq-localization";
import type { FaqAiMode } from "@/lib/ai/deepseek-faq-localization";

export type FaqAiStatus = {
  enabled: boolean;
  hasApiKey: boolean;
  model: string;
};

type FaqLocale = (typeof faqLocales)[number];
type GenericLocales = Record<FaqLocale, Record<string, string>>;
type GenericDraft = {
  mode: FaqAiMode;
  locales: Partial<Record<FaqLocale, Record<string, string>>>;
  changed?: boolean;
  changedFields?: string[];
  changeSummary?: string[];
  requestId: string;
};

function FaqAiPanel({
  kind,
  aiStatus,
  values,
  legacy,
  activeLocale,
  categoryNames,
  onApply
}: {
  kind: "item" | "category";
  aiStatus: FaqAiStatus;
  values: GenericLocales;
  legacy: Record<string, string>;
  activeLocale: FaqLocale;
  categoryNames?: Partial<Record<FaqLocale, string>>;
  onApply: (values: GenericLocales) => void;
}) {
  const fields = kind === "item" ? ["question", "answer"] : ["name", "description"];
  const fieldLabels = kind === "item"
    ? { question: "问题", answer: "答案" }
    : { name: "分类名称", description: "分类描述" };
  const [sourceLocale, setSourceLocale] = useState<FaqLocale>(activeLocale);
  const [instructions, setInstructions] = useState("");
  const [fillBlankOnly, setFillBlankOnly] = useState(true);
  const [draft, setDraft] = useState<GenericDraft>();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string }>();
  const [confirmApply, setConfirmApply] = useState<{ keys: Set<string>; overwriteCount: number; onlyBlank: boolean }>();
  const [lastMode, setLastMode] = useState<FaqAiMode>("all_locales");
  const [pending, startTransition] = useTransition();

  function generate(mode: FaqAiMode) {
    if (mode === "optimize_current") {
      const current = values[activeLocale];
      const missing = kind === "item"
        ? !current.question.trim() || !current.answer.trim()
        : !current.name.trim();
      if (missing) {
        setFeedback({
          type: "error",
          message: kind === "item"
            ? "请先填写当前语言的问题和答案，再执行优化。"
            : "请先填写当前语言的分类名称，再执行优化。"
        });
        return;
      }
    }

    const formData = new FormData();
    formData.set("clientRequestId", crypto.randomUUID());
    formData.set("mode", mode);
    formData.set("sourceLocale", mode === "optimize_current" ? activeLocale : sourceLocale);
    formData.set("targetLocale", activeLocale);
    formData.set("additionalInstructions", instructions);
    formData.set("currentLocales", JSON.stringify(values));
    formData.set("legacy", JSON.stringify(legacy));
    if (categoryNames) formData.set("categoryNames", JSON.stringify(categoryNames));
    setFeedback(undefined);
    setLastMode(mode);

    startTransition(async () => {
      const result = kind === "item"
        ? await generateFaqLocalizationDraft(formData)
        : await generateFaqCategoryLocalizationDraft(formData);
      if (!result.ok) {
        setFeedback({ type: "error", message: `${result.error}（请求 ID：${result.requestId}）` });
        return;
      }

      const nextDraft = {
        ...(result.draft as Omit<GenericDraft, "requestId">),
        requestId: result.requestId
      };
      setDraft(nextDraft);

      if (mode === "optimize_current") {
        if (!nextDraft.changed) {
          setSelected(new Set());
          setFeedback({
            type: "success",
            message: `未检测到可见变化。当前内容可能已经足够清晰，也可以填写具体优化要求后重新生成。（请求 ID：${result.requestId}）`
          });
          return;
        }
        setSelected(new Set(
          (nextDraft.changedFields ?? []).map((field) => `${activeLocale}:${field}`)
        ));
        setFeedback({
          type: "success",
          message: `检测到可应用的优化，请预览后确认。（请求 ID：${result.requestId}）`
        });
        return;
      }

      setSelected(new Set(
        faqLocales.flatMap((locale) => fields
          .filter((field) => nextDraft.locales[locale]?.[field] !== undefined)
          .filter((field) => !fillBlankOnly || !values[locale][field].trim())
          .map((field) => `${locale}:${field}`))
      ));
      setFeedback({ type: "success", message: `多语言草稿已生成，请预览后应用。（请求 ID：${result.requestId}）` });
    });
  }

  function apply(keys: Set<string>, onlyBlank: boolean) {
    if (!draft || !draft.changed && draft.mode === "optimize_current") return;
    const next = Object.fromEntries(
      faqLocales.map((locale) => [locale, { ...values[locale] }])
    ) as GenericLocales;
    for (const key of keys) {
      const [locale, field] = key.split(":") as [FaqLocale, string];
      const aiValue = draft.locales[locale]?.[field];
      if (aiValue === undefined) continue;
      if (onlyBlank && next[locale][field].trim()) continue;
      next[locale][field] = aiValue;
    }
    onApply(next);
    const appliedMode = draft.mode;
    setDraft(undefined);
    setConfirmApply(undefined);
    setFeedback({
      type: "success",
      message: appliedMode === "optimize_current"
        ? "AI 优化草稿已应用，尚未保存。"
        : "AI 多语言草稿已应用到当前表单，尚未保存。"
    });
  }

  function requestApply(keys: Set<string>, onlyBlank: boolean) {
    if (!keys.size) {
      setFeedback({ type: "error", message: "请至少选择一个真正发生变化的字段。" });
      return;
    }
    const overwriteCount = Array.from(keys).filter((key) => {
      const [locale, field] = key.split(":") as [FaqLocale, string];
      return Boolean(values[locale][field].trim());
    }).length;
    if (!onlyBlank && overwriteCount > 0) {
      setConfirmApply({ keys, overwriteCount, onlyBlank });
      return;
    }
    apply(keys, onlyBlank);
  }

  const optimizationLocale = draft?.mode === "optimize_current"
    ? faqLocales.find((locale) => Boolean(draft.locales[locale])) ?? activeLocale
    : activeLocale;
  const previewLocales = draft?.mode === "optimize_current" ? [optimizationLocale] : faqLocales;
  const allDraftKeys = new Set(
    previewLocales.flatMap((locale) => fields
      .filter((field) => draft?.locales[locale]?.[field] !== undefined)
      .filter((field) => draft?.mode !== "optimize_current" || draft.changedFields?.includes(field))
      .map((field) => `${locale}:${field}`))
  );
  const noOptimizationChanges = draft?.mode === "optimize_current" && !draft.changed;

  return (
    <section className="space-y-4 rounded-xl border bg-muted/20 p-4">
      <AdminToast type={feedback?.type} message={feedback?.message} />
      <div>
        <h3 className="font-semibold">{kind === "item" ? "AI FAQ 草稿" : "AI 分类草稿"}</h3>
        <p className="mt-1 text-sm text-muted-foreground">AI 只生成预览草稿，不会直接写入数据库。</p>
      </div>
      {!aiStatus.enabled || !aiStatus.hasApiKey ? (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
          DeepSeek 尚未启用或缺少 API Key，请先到“站点配置 → AI 内容生成”完成设置。
        </p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-2 text-sm">
              <span className="font-medium">生成全部语言的源语言</span>
              <select value={sourceLocale} onChange={(event) => setSourceLocale(event.target.value as FaqLocale)} className="h-10 w-full rounded-md border bg-background px-3">
                {faqLocales.map((locale) => <option key={locale} value={locale}>{faqLocaleLabels[locale]}</option>)}
              </select>
              <span className="block text-xs text-muted-foreground">“生成全部语言”会以这里选择的语言作为事实和内容来源。</span>
            </label>
            <label className="flex items-center gap-2 self-start pt-8 text-sm">
              <input type="checkbox" checked={fillBlankOnly} onChange={(event) => setFillBlankOnly(event.target.checked)} className="h-4 w-4" />
              生成全部语言时仅填充空白字段
            </label>
          </div>
          <label className="block space-y-2 text-sm">
            <span className="font-medium">补充要求 / 事实依据</span>
            <textarea
              value={instructions}
              maxLength={faqFieldLimits.aiInstructions}
              onChange={(event) => setInstructions(event.target.value)}
              className="min-h-24 w-full rounded-md border bg-background px-3 py-2"
              placeholder={kind === "item" ? "补充事实，或指定“表达更简洁”“语气更专业”“减少重复内容”等优化要求。" : "补充分类用途，或指定语气、简洁程度和目标用户。"}
            />
            <span className="block text-xs text-muted-foreground">{instructions.length}/{faqFieldLimits.aiInstructions} · 当前模型：{aiStatus.model}</span>
          </label>
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={pending} onClick={() => generate("all_locales")}>{pending ? "生成中…" : "生成全部语言"}</Button>
            <Button type="button" variant="outline" disabled={pending} onClick={() => generate("optimize_current")}>优化当前语言</Button>
          </div>
        </>
      )}
      {feedback ? <p className="text-sm text-muted-foreground" role="status">{feedback.message}</p> : null}
      {draft ? (
        <div className="space-y-4 border-t pt-4">
          <div>
            <h4 className="font-semibold">{draft.mode === "optimize_current" ? "当前语言优化预览" : "多语言草稿预览"}</h4>
            <p className="mt-1 text-xs text-muted-foreground">请求 ID：{draft.requestId}</p>
          </div>

          {noOptimizationChanges ? (
            <div className="rounded-lg border bg-card p-4" role="status">
              <div className="flex items-center gap-2 font-medium">
                <Sparkles className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                当前内容与 AI 返回内容一致
              </div>
              <p className="mt-2 text-sm text-muted-foreground">没有需要应用的更改。可以补充更具体的优化要求后重新生成。</p>
            </div>
          ) : null}

          {draft.mode === "optimize_current" && draft.changed && draft.changeSummary?.length ? (
            <div className="rounded-lg border bg-card p-4">
              <h5 className="font-medium">本次优化点</h5>
              <ul className="mt-2 list-disc space-y-1 ps-5 text-sm text-muted-foreground">
                {draft.changeSummary.map((summary) => <li key={summary}>{summary}</li>)}
              </ul>
            </div>
          ) : null}

          {!noOptimizationChanges ? (
            <div className="grid gap-3">
              {previewLocales.flatMap((locale) => {
                const localeDraft = draft.locales[locale];
                if (!localeDraft) return [];
                return [(
                  <section key={locale} className="rounded-lg border bg-background p-3" dir={locale === "ar" ? "rtl" : "ltr"}>
                    <h5 className="font-medium">{faqLocaleLabels[locale]}</h5>
                    <div className="mt-3 grid gap-3">
                      {fields.map((field) => {
                        const key = `${locale}:${field}`;
                        const current = values[locale][field];
                        const ai = localeDraft[field] || "";
                        const fieldChanged = draft.mode !== "optimize_current" || draft.changedFields?.includes(field);
                        return (
                          <label key={field} className={`grid gap-2 rounded-md border p-3 text-sm sm:grid-cols-[auto_1fr_1fr] ${fieldChanged ? "" : "opacity-60"}`}>
                            <input
                              type="checkbox"
                              checked={selected.has(key)}
                              disabled={!fieldChanged}
                              onChange={(event) => setSelected((currentSelected) => {
                                const next = new Set(currentSelected);
                                if (event.target.checked) next.add(key); else next.delete(key);
                                return next;
                              })}
                              className="mt-1 h-4 w-4"
                            />
                            <span>
                              <strong>{fieldLabels[field as keyof typeof fieldLabels]} · 优化前</strong>
                              <span className="mt-1 block whitespace-pre-wrap text-muted-foreground">{current || "（空）"}</span>
                              <span className="mt-2 block text-xs text-muted-foreground">{current.length} 字符</span>
                            </span>
                            <span>
                              <strong>{draft.mode === "optimize_current" ? "优化后" : "AI 草稿"}</strong>
                              <span className="mt-1 block whitespace-pre-wrap text-muted-foreground">{ai}</span>
                              <span className="mt-2 block text-xs text-muted-foreground">{current.length} → {ai.length} 字符{fieldChanged ? "" : " · 无变化"}</span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </section>
                )];
              })}
            </div>
          ) : null}

          <div className="flex flex-wrap gap-2">
            {!noOptimizationChanges ? (
              <>
                <Button type="button" onClick={() => requestApply(selected, draft.mode === "all_locales" && fillBlankOnly)}>应用所选</Button>
                <Button type="button" variant="outline" onClick={() => requestApply(allDraftKeys, false)}>应用全部</Button>
              </>
            ) : null}
            <Button type="button" variant="outline" disabled={pending} onClick={() => generate(lastMode)}>重新生成</Button>
            <Button type="button" variant="ghost" onClick={() => setDraft(undefined)}>取消</Button>
          </div>
        </div>
      ) : null}
      {confirmApply ? (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4" role="presentation">
          <section role="alertdialog" aria-modal="true" aria-labelledby={`faq-ai-overwrite-${kind}`} className="w-full max-w-md rounded-xl border bg-background p-5 shadow-2xl">
            <h3 id={`faq-ai-overwrite-${kind}`} className="text-lg font-semibold">确认覆盖人工内容？</h3>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">本次会覆盖 {confirmApply.overwriteCount} 个已有字段。草稿仍只应用到表单，保存前可以继续检查。</p>
            <div className="mt-5 flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={() => setConfirmApply(undefined)}>取消</Button>
              <Button type="button" onClick={() => apply(confirmApply.keys, confirmApply.onlyBlank)}>确认应用</Button>
            </div>
          </section>
        </div>
      ) : null}
    </section>
  );
}

export function FaqItemAiAssistant({
  aiStatus,
  values,
  legacy,
  activeLocale,
  categoryNames,
  onApply
}: {
  aiStatus: FaqAiStatus;
  values: Record<FaqLocale, FaqItemLocaleValue>;
  legacy: FaqItemLocaleValue;
  activeLocale: FaqLocale;
  categoryNames: Partial<Record<FaqLocale, string>>;
  onApply: (values: Record<FaqLocale, FaqItemLocaleValue>) => void;
}) {
  return (
    <FaqAiPanel
      kind="item"
      aiStatus={aiStatus}
      values={values as unknown as GenericLocales}
      legacy={legacy}
      activeLocale={activeLocale}
      categoryNames={categoryNames}
      onApply={(next) => onApply(next as unknown as Record<FaqLocale, FaqItemLocaleValue>)}
    />
  );
}

export function FaqCategoryAiAssistant({
  aiStatus,
  values,
  legacy,
  activeLocale,
  onApply
}: {
  aiStatus: FaqAiStatus;
  values: Record<FaqLocale, FaqCategoryLocaleValue>;
  legacy: FaqCategoryLocaleValue;
  activeLocale: FaqLocale;
  onApply: (values: Record<FaqLocale, FaqCategoryLocaleValue>) => void;
}) {
  return (
    <FaqAiPanel
      kind="category"
      aiStatus={aiStatus}
      values={values as unknown as GenericLocales}
      legacy={legacy}
      activeLocale={activeLocale}
      onApply={(next) => onApply(next as unknown as Record<FaqLocale, FaqCategoryLocaleValue>)}
    />
  );
}
