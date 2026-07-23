"use client";

import { useState, useTransition } from "react";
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

export type FaqAiStatus = {
  enabled: boolean;
  hasApiKey: boolean;
  model: string;
};

type GenericLocales = Record<(typeof faqLocales)[number], Record<string, string>>;
type GenericDraft = { locales: Partial<Record<(typeof faqLocales)[number], Record<string, string>>> };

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
  activeLocale: (typeof faqLocales)[number];
  categoryNames?: Partial<Record<(typeof faqLocales)[number], string>>;
  onApply: (values: GenericLocales) => void;
}) {
  const fields = kind === "item" ? ["question", "answer"] : ["name", "description"];
  const fieldLabels = kind === "item"
    ? { question: "问题", answer: "答案" }
    : { name: "分类名称", description: "分类描述" };
  const [sourceLocale, setSourceLocale] = useState<(typeof faqLocales)[number]>(activeLocale);
  const [instructions, setInstructions] = useState("");
  const [fillBlankOnly, setFillBlankOnly] = useState(true);
  const [draft, setDraft] = useState<GenericDraft>();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string }>();
  const [confirmApply, setConfirmApply] = useState<{ keys: Set<string>; overwriteCount: number; onlyBlank: boolean }>();
  const [pending, startTransition] = useTransition();

  function generate(mode: "all_locales" | "single_locale") {
    const formData = new FormData();
    formData.set("clientRequestId", crypto.randomUUID());
    formData.set("mode", mode);
    formData.set("sourceLocale", sourceLocale);
    formData.set("targetLocale", activeLocale);
    formData.set("additionalInstructions", instructions);
    formData.set("currentLocales", JSON.stringify(values));
    formData.set("legacy", JSON.stringify(legacy));
    if (categoryNames) formData.set("categoryNames", JSON.stringify(categoryNames));
    setFeedback(undefined);
    startTransition(async () => {
      const result = kind === "item"
        ? await generateFaqLocalizationDraft(formData)
        : await generateFaqCategoryLocalizationDraft(formData);
      if (!result.ok) {
        setFeedback({ type: "error", message: `${result.error}（请求 ID：${result.requestId}）` });
        return;
      }
      const nextDraft = result.draft as GenericDraft;
      setDraft(nextDraft);
      setSelected(new Set(
        faqLocales.flatMap((locale) => fields
          .filter((field) => nextDraft.locales[locale]?.[field] !== undefined)
          .filter((field) => !fillBlankOnly || !values[locale][field].trim())
          .map((field) => `${locale}:${field}`))
      ));
      setFeedback({ type: "success", message: `草稿已生成，请预览后应用。（请求 ID：${result.requestId}）` });
    });
  }

  function apply(keys: Set<string>, onlyBlank = fillBlankOnly) {
    if (!draft) return;
    const next = Object.fromEntries(
      faqLocales.map((locale) => [locale, { ...values[locale] }])
    ) as GenericLocales;
    for (const key of keys) {
      const [locale, field] = key.split(":") as [(typeof faqLocales)[number], string];
      const aiValue = draft.locales[locale]?.[field];
      if (aiValue === undefined) continue;
      if (onlyBlank && next[locale][field].trim()) continue;
      next[locale][field] = aiValue;
    }
    onApply(next);
    setDraft(undefined);
    setConfirmApply(undefined);
    setFeedback({ type: "success", message: "AI 草稿已应用到当前表单，尚未保存。" });
  }

  function requestApply(keys: Set<string>, onlyBlank = fillBlankOnly) {
    if (!keys.size) {
      setFeedback({ type: "error", message: "请至少选择一个需要应用的字段。" });
      return;
    }
    const overwriteCount = Array.from(keys).filter((key) => {
      const [locale, field] = key.split(":") as [(typeof faqLocales)[number], string];
      return Boolean(values[locale][field].trim());
    }).length;
    if (!onlyBlank && overwriteCount > 0) {
      setConfirmApply({ keys, overwriteCount, onlyBlank });
      return;
    }
    apply(keys, onlyBlank);
  }

  const allDraftKeys = new Set(
    faqLocales.flatMap((locale) => fields
      .filter((field) => draft?.locales[locale]?.[field] !== undefined)
      .map((field) => `${locale}:${field}`))
  );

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
              <span className="font-medium">源语言</span>
              <select value={sourceLocale} onChange={(event) => setSourceLocale(event.target.value as (typeof faqLocales)[number])} className="h-10 w-full rounded-md border bg-background px-3">
                {faqLocales.map((locale) => <option key={locale} value={locale}>{faqLocaleLabels[locale]}</option>)}
              </select>
            </label>
            <label className="flex items-end gap-2 pb-2 text-sm">
              <input type="checkbox" checked={fillBlankOnly} onChange={(event) => setFillBlankOnly(event.target.checked)} className="h-4 w-4" />
              仅填充空白字段
            </label>
          </div>
          <label className="block space-y-2 text-sm">
            <span className="font-medium">补充要求 / 事实依据</span>
            <textarea
              value={instructions}
              maxLength={faqFieldLimits.aiInstructions}
              onChange={(event) => setInstructions(event.target.value)}
              className="min-h-24 w-full rounded-md border bg-background px-3 py-2"
              placeholder={kind === "item" ? "补充配送、退款、付款等可验证事实；AI 不会自行编造政策。" : "补充分类用途或术语要求。"}
            />
            <span className="block text-xs text-muted-foreground">{instructions.length}/{faqFieldLimits.aiInstructions} · 当前模型：{aiStatus.model}</span>
          </label>
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={pending} onClick={() => generate("all_locales")}>{pending ? "生成中…" : "生成全部六语言"}</Button>
            <Button type="button" variant="outline" disabled={pending} onClick={() => generate("single_locale")}>优化当前语言</Button>
          </div>
        </>
      )}
      {feedback ? <p className="text-sm text-muted-foreground" role="status">{feedback.message}</p> : null}
      {draft ? (
        <div className="space-y-4 border-t pt-4">
          <h4 className="font-semibold">草稿预览</h4>
          <div className="grid gap-3">
            {faqLocales.flatMap((locale) => {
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
                      return (
                        <label key={field} className="grid gap-2 rounded-md border p-3 text-sm sm:grid-cols-[auto_1fr_1fr]">
                          <input
                            type="checkbox"
                            checked={selected.has(key)}
                            onChange={(event) => setSelected((currentSelected) => {
                              const next = new Set(currentSelected);
                              if (event.target.checked) next.add(key); else next.delete(key);
                              return next;
                            })}
                            className="mt-1 h-4 w-4"
                          />
                          <span><strong>{fieldLabels[field as keyof typeof fieldLabels]} · 当前</strong><span className="mt-1 block whitespace-pre-wrap text-muted-foreground">{current || "（空）"}</span></span>
                          <span><strong>AI · {ai.length} 字符</strong><span className="mt-1 block whitespace-pre-wrap text-muted-foreground">{ai}</span></span>
                        </label>
                      );
                    })}
                  </div>
                </section>
              )];
            })}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={() => requestApply(selected)}>应用所选</Button>
            <Button type="button" variant="outline" onClick={() => requestApply(allDraftKeys, false)}>应用全部</Button>
            <Button type="button" variant="outline" disabled={pending} onClick={() => generate("all_locales")}>重新生成</Button>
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
  values: Record<(typeof faqLocales)[number], FaqItemLocaleValue>;
  legacy: FaqItemLocaleValue;
  activeLocale: (typeof faqLocales)[number];
  categoryNames: Partial<Record<(typeof faqLocales)[number], string>>;
  onApply: (values: Record<(typeof faqLocales)[number], FaqItemLocaleValue>) => void;
}) {
  return (
    <FaqAiPanel
      kind="item"
      aiStatus={aiStatus}
      values={values as unknown as GenericLocales}
      legacy={legacy}
      activeLocale={activeLocale}
      categoryNames={categoryNames}
      onApply={(next) => onApply(next as unknown as Record<(typeof faqLocales)[number], FaqItemLocaleValue>)}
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
  values: Record<(typeof faqLocales)[number], FaqCategoryLocaleValue>;
  legacy: FaqCategoryLocaleValue;
  activeLocale: (typeof faqLocales)[number];
  onApply: (values: Record<(typeof faqLocales)[number], FaqCategoryLocaleValue>) => void;
}) {
  return (
    <FaqAiPanel
      kind="category"
      aiStatus={aiStatus}
      values={values as unknown as GenericLocales}
      legacy={legacy}
      activeLocale={activeLocale}
      onApply={(next) => onApply(next as unknown as Record<(typeof faqLocales)[number], FaqCategoryLocaleValue>)}
    />
  );
}
