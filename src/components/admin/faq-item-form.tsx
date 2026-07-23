"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import {
  FaqItemAiAssistant,
  type FaqAiStatus
} from "@/components/admin/faq-ai-assistants";
import { FaqLocaleStatusIcon } from "@/components/admin/faq-locale-status-icon";
import { UnsavedStatusIndicator } from "@/components/admin/unsaved-status-indicator";
import { useAdminUnsavedChanges } from "@/components/admin/unsaved-changes-provider";
import { Button } from "@/components/ui/button";
import {
  deleteFaqItemById,
  saveFaqItem
} from "@/lib/admin/faq-actions";
import {
  faqFieldLimits,
  faqLocaleLabels,
  faqLocales,
  type FaqItemLocaleValue
} from "@/lib/faq-localization";

export type FaqFormCategory = {
  id: string;
  name: string;
  isActive: boolean;
  localizedNames: Partial<Record<(typeof faqLocales)[number], string>>;
};

export type FaqItemFormData = {
  id: string;
  categoryId: string;
  sortOrder: number;
  isPublished: boolean;
  legacyQuestion: string;
  legacyAnswer: string;
  translations: Record<(typeof faqLocales)[number], FaqItemLocaleValue>;
  fallbackValues: Record<(typeof faqLocales)[number], FaqItemLocaleValue & { source: string }>;
};

function emptyTranslations() {
  return Object.fromEntries(
    faqLocales.map((locale) => [locale, { question: "", answer: "" }])
  ) as FaqItemFormData["translations"];
}

export function FaqItemForm({
  item,
  categories,
  aiStatus
}: {
  item?: FaqItemFormData | null;
  categories: FaqFormCategory[];
  aiStatus: FaqAiStatus;
}) {
  const router = useRouter();
  const dirtySource = item ? `faq-item-${item.id}` : "faq-item-new";
  const { setUnsavedChangesSource } = useAdminUnsavedChanges();
  const [activeLocale, setActiveLocale] = useState<(typeof faqLocales)[number]>("zh");
  const [values, setValues] = useState(item?.translations ?? emptyTranslations);
  const [categoryId, setCategoryId] = useState(item?.categoryId ?? "");
  const [sortOrder, setSortOrder] = useState(item?.sortOrder ?? 0);
  const [published, setPublished] = useState(item?.isPublished ?? false);
  const [isDirty, setIsDirty] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saved" | "error">("idle");
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string }>();
  const [showLegacyConfirm, setShowLegacyConfirm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [aiDraftApplied, setAiDraftApplied] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => () => setUnsavedChangesSource(dirtySource, false), [dirtySource, setUnsavedChangesSource]);

  function markDirty() {
    setIsDirty(true);
    setSaveStatus("idle");
    setUnsavedChangesSource(dirtySource, true);
  }

  function updateLocale(field: keyof FaqItemLocaleValue, value: string) {
    setValues((current) => ({
      ...current,
      [activeLocale]: { ...current[activeLocale], [field]: value }
    }));
    markDirty();
  }

  function submit(intent: "draft" | "publish") {
    const formData = new FormData();
    if (item) formData.set("id", item.id);
    formData.set("sourceLocale", activeLocale);
    formData.set("categoryId", categoryId);
    formData.set("sortOrder", String(sortOrder));
    formData.set("intent", intent);
    for (const locale of faqLocales) {
      formData.set(`${locale}_question`, values[locale].question);
      formData.set(`${locale}_answer`, values[locale].answer);
    }
    startTransition(async () => {
      const result = await saveFaqItem(formData);
      if (!result.ok) {
        setSaveStatus("error");
        setFeedback({ type: "error", message: result.message });
        if (result.locale && faqLocales.includes(result.locale as (typeof faqLocales)[number])) {
          setActiveLocale(result.locale as (typeof faqLocales)[number]);
        }
        return;
      }
      setPublished(intent === "publish");
      setIsDirty(false);
      setSaveStatus("saved");
      setAiDraftApplied(false);
      setUnsavedChangesSource(dirtySource, false);
      setFeedback({ type: "success", message: result.message });
      if (!item && result.id) {
        router.replace(`/admin/faqs/${result.id}`);
      } else {
        router.refresh();
      }
    });
  }

  function deleteItem() {
    if (!item) return;
    startTransition(async () => {
      const result = await deleteFaqItemById(item.id);
      if (!result.ok) {
        setFeedback({ type: "error", message: result.message });
        return;
      }
      setUnsavedChangesSource(dirtySource, false);
      router.replace("/admin/faqs");
    });
  }

  const current = values[activeLocale];
  const fallback = item?.fallbackValues[activeLocale];
  const legacyAvailable = Boolean(item?.legacyQuestion && item?.legacyAnswer);

  return (
    <>
      <AdminToast type={feedback?.type} message={feedback?.message} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
        <div className="space-y-6">
          <section className="space-y-5 rounded-xl border bg-card p-5">
            <div>
              <h2 className="text-xl font-semibold">多语言 FAQ 内容</h2>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                问题和答案必须成对填写。缺失语言会在前台按 English、legacy 旧内容的顺序回退。
              </p>
            </div>

            <div className="flex flex-wrap gap-2 border-b pb-4" role="tablist" aria-label="FAQ 内容语言">
              {faqLocales.map((locale) => {
                const complete = Boolean(values[locale].question.trim() && values[locale].answer.trim());
                const partial = Boolean(values[locale].question.trim()) !== Boolean(values[locale].answer.trim());
                const status = complete ? "complete" : partial ? "partial" : "empty";
                return (
                  <button
                    key={locale}
                    type="button"
                    role="tab"
                    aria-selected={activeLocale === locale}
                    onClick={() => setActiveLocale(locale)}
                    className={`inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium ${
                      activeLocale === locale
                        ? "bg-primary text-primary-foreground"
                        : partial
                          ? "border border-destructive bg-destructive/5 text-destructive"
                          : "border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    <span>{faqLocaleLabels[locale]}</span>
                    <FaqLocaleStatusIcon status={status} active={activeLocale === locale} />
                  </button>
                );
              })}
            </div>

            <div role="tabpanel" className="space-y-5" dir={activeLocale === "ar" ? "rtl" : "ltr"}>
              <label className="block space-y-2 text-sm">
                <span className="font-medium">问题</span>
                <input
                  value={current.question}
                  maxLength={faqFieldLimits.question}
                  onChange={(event) => updateLocale("question", event.target.value)}
                  className="h-11 w-full rounded-md border bg-background px-3"
                />
                <span className="block text-xs text-muted-foreground">{current.question.length}/{faqFieldLimits.question}</span>
              </label>
              <label className="block space-y-2 text-sm">
                <span className="font-medium">答案</span>
                <textarea
                  value={current.answer}
                  maxLength={faqFieldLimits.answer}
                  rows={14}
                  onChange={(event) => updateLocale("answer", event.target.value)}
                  className="w-full rounded-md border bg-background px-3 py-2 leading-7"
                />
                <span className="block text-xs text-muted-foreground">{current.answer.length}/{faqFieldLimits.answer}</span>
              </label>
            </div>

            {item ? (
              <div className="rounded-lg border bg-muted/20 p-4 text-sm">
                <p className="font-medium">当前前台回退预览</p>
                <p className="mt-2 text-xs text-muted-foreground">来源：{fallback?.source || "无可用内容"}</p>
                <p className="mt-2 font-medium">{fallback?.question || "暂无可显示的问题"}</p>
                <p className="mt-2 whitespace-pre-wrap leading-6 text-muted-foreground">{fallback?.answer || "暂无可显示的答案"}</p>
                {legacyAvailable ? (
                  <Button type="button" size="sm" variant="outline" className="mt-3" onClick={() => setShowLegacyConfirm(true)}>
                    将旧内容导入当前语言
                  </Button>
                ) : null}
              </div>
            ) : null}

            {aiDraftApplied ? (
              <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100" role="status">
                AI 草稿只应用到当前表单，尚未保存。
              </div>
            ) : null}
          </section>
          <FaqItemAiAssistant
            aiStatus={aiStatus}
            values={values}
            legacy={{
              question: item?.legacyQuestion || "",
              answer: item?.legacyAnswer || ""
            }}
            activeLocale={activeLocale}
            categoryNames={categories.find((category) => category.id === categoryId)?.localizedNames || {}}
            onApply={(nextValues) => {
              setValues(nextValues);
              setAiDraftApplied(true);
              markDirty();
            }}
          />
        </div>

        <aside className="space-y-4 xl:sticky xl:top-4">
          <section className="space-y-4 rounded-xl border bg-card p-5">
            <h2 className="font-semibold">发布设置</h2>
            <UnsavedStatusIndicator
              isDirty={isDirty}
              isSaving={pending}
              saveStatus={saveStatus}
              errorMessage={feedback?.type === "error" ? feedback.message : undefined}
            />
            <label className="block space-y-2 text-sm">
              <span className="font-medium">分类</span>
              <select
                value={categoryId}
                onChange={(event) => { setCategoryId(event.target.value); markDirty(); }}
                className="h-10 w-full rounded-md border bg-background px-3"
              >
                <option value="">未分类</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}{category.isActive ? "" : "（已停用）"}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-2 text-sm">
              <span className="font-medium">排序</span>
              <input
                type="number"
                value={sortOrder}
                onChange={(event) => { setSortOrder(Number(event.target.value)); markDirty(); }}
                className="h-10 w-full rounded-md border bg-background px-3"
              />
              <span className="block text-xs text-muted-foreground">数字越小越靠前。</span>
            </label>
            <div className="grid gap-2">
              <Button type="button" disabled={pending} onClick={() => submit(published ? "publish" : "draft")}>
                {pending ? "保存中…" : published ? "保存修改" : "保存草稿"}
              </Button>
              {!published ? (
                <Button type="button" disabled={pending} variant="outline" onClick={() => submit("publish")}>
                  保存并发布
                </Button>
              ) : (
                <Button type="button" disabled={pending} variant="outline" onClick={() => submit("draft")}>
                  转为草稿
                </Button>
              )}
              {published ? (
                <Button asChild type="button" variant="outline">
                  <Link href={`/faq#faq-${item?.id ?? ""}`} target="_blank" rel="noopener noreferrer">查看前台 FAQ</Link>
                </Button>
              ) : null}
            </div>
          </section>

          {item ? (
            <section className="space-y-3 rounded-xl border bg-card p-5">
              <h2 className="font-semibold">Legacy 旧内容（只读）</h2>
              <p className="text-sm font-medium">{item.legacyQuestion || "未设置"}</p>
              <p className="max-h-40 overflow-y-auto whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{item.legacyAnswer || "未设置"}</p>
              <Button type="button" variant="destructive" className="w-full" disabled={pending} onClick={() => setShowDeleteConfirm(true)}>
                删除 FAQ
              </Button>
            </section>
          ) : null}
        </aside>
      </div>

      {showLegacyConfirm && item ? (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" role="presentation">
          <section role="alertdialog" aria-modal="true" aria-labelledby="faq-import-title" className="w-full max-w-md rounded-xl border bg-background p-5 shadow-2xl">
            <h2 id="faq-import-title" className="text-lg font-semibold">导入旧内容到{faqLocaleLabels[activeLocale]}？</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">当前语言输入会被旧问题和答案覆盖。此操作只修改表单，仍需点击保存才会写入数据库。</p>
            <div className="mt-5 flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={() => setShowLegacyConfirm(false)}>取消</Button>
              <Button
                type="button"
                onClick={() => {
                  setValues((currentValues) => ({
                    ...currentValues,
                    [activeLocale]: {
                      question: item.legacyQuestion,
                      answer: item.legacyAnswer
                    }
                  }));
                  markDirty();
                  setShowLegacyConfirm(false);
                }}
              >
                导入到表单
              </Button>
            </div>
          </section>
        </div>
      ) : null}

      {showDeleteConfirm && item ? (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" role="presentation">
          <section role="alertdialog" aria-modal="true" aria-labelledby="faq-delete-form-title" className="w-full max-w-md rounded-xl border bg-background p-5 shadow-2xl">
            <h2 id="faq-delete-form-title" className="text-lg font-semibold">确认删除这条 FAQ？</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">Legacy 内容和所有语言翻译都会删除，且无法恢复。</p>
            <div className="mt-5 flex justify-end gap-3">
              <Button type="button" variant="outline" disabled={pending} onClick={() => setShowDeleteConfirm(false)}>取消</Button>
              <Button type="button" variant="destructive" disabled={pending} onClick={deleteItem}>{pending ? "删除中…" : "确认删除"}</Button>
            </div>
          </section>
        </div>
      ) : null}
    </>
  );
}
