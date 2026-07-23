"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import {
  FaqCategoryAiAssistant,
  type FaqAiStatus
} from "@/components/admin/faq-ai-assistants";
import { FaqLocaleStatusIcon } from "@/components/admin/faq-locale-status-icon";
import { UnsavedStatusIndicator } from "@/components/admin/unsaved-status-indicator";
import { useAdminUnsavedChanges } from "@/components/admin/unsaved-changes-provider";
import { Button } from "@/components/ui/button";
import {
  deleteFaqCategoryById,
  saveFaqCategory
} from "@/lib/admin/faq-actions";
import {
  faqFieldLimits,
  faqLocaleLabels,
  faqLocales,
  type FaqCategoryLocaleValue
} from "@/lib/faq-localization";

export type FaqCategoryEditorRow = {
  id: string;
  slug: string;
  legacyName: string;
  legacyDescription: string;
  sortOrder: number;
  isActive: boolean;
  itemCount: number;
  translations: Record<(typeof faqLocales)[number], FaqCategoryLocaleValue>;
};

function emptyTranslations() {
  return Object.fromEntries(
    faqLocales.map((locale) => [locale, { name: "", description: "" }])
  ) as FaqCategoryEditorRow["translations"];
}

function CategoryEditor({
  row,
  onSaved,
  onDelete,
  aiStatus
}: {
  row?: FaqCategoryEditorRow;
  onSaved: (message: string) => void;
  onDelete: (row: FaqCategoryEditorRow) => void;
  aiStatus: FaqAiStatus;
}) {
  const source = row ? `faq-category-${row.id}` : "faq-category-new";
  const { setUnsavedChangesSource } = useAdminUnsavedChanges();
  const [activeLocale, setActiveLocale] = useState<(typeof faqLocales)[number]>("zh");
  const [values, setValues] = useState(row?.translations ?? emptyTranslations);
  const [slug, setSlug] = useState(row?.slug ?? "");
  const [sortOrder, setSortOrder] = useState(row?.sortOrder ?? 0);
  const [isActive, setIsActive] = useState(row?.isActive ?? true);
  const [isDirty, setIsDirty] = useState(false);
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string }>();
  const [showLegacyConfirm, setShowLegacyConfirm] = useState(false);

  useEffect(() => () => setUnsavedChangesSource(source, false), [setUnsavedChangesSource, source]);

  function dirty() {
    setIsDirty(true);
    setUnsavedChangesSource(source, true);
  }

  function updateLocale(field: keyof FaqCategoryLocaleValue, value: string) {
    setValues((current) => ({
      ...current,
      [activeLocale]: { ...current[activeLocale], [field]: value }
    }));
    dirty();
  }

  function submit() {
    const formData = new FormData();
    if (row) formData.set("categoryId", row.id);
    formData.set("sourceLocale", activeLocale);
    formData.set("slug", slug);
    formData.set("sortOrder", String(sortOrder));
    formData.set("isActive", String(isActive));
    for (const locale of faqLocales) {
      formData.set(`${locale}_name`, values[locale].name);
      formData.set(`${locale}_description`, values[locale].description);
    }
    startTransition(async () => {
      const result = await saveFaqCategory(formData);
      if (!result.ok) {
        setFeedback({ type: "error", message: result.message });
        if (result.locale && faqLocales.includes(result.locale as (typeof faqLocales)[number])) {
          setActiveLocale(result.locale as (typeof faqLocales)[number]);
        }
        return;
      }
      setUnsavedChangesSource(source, false);
      setIsDirty(false);
      setFeedback({ type: "success", message: result.message });
      if (!row) {
        setValues(emptyTranslations());
        setSlug("");
        setSortOrder(0);
        setIsActive(true);
        setActiveLocale("zh");
      }
      onSaved(result.message);
    });
  }

  const current = values[activeLocale];
  const legacyAvailable = Boolean(row?.legacyName || row?.legacyDescription);

  return (
    <section className="space-y-5 rounded-xl border bg-card p-5">
      <AdminToast type={feedback?.type} message={feedback?.message} />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">{row ? (values.zh.name || values.en.name || row.legacyName) : "新增 FAQ 分类"}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {row ? `当前包含 ${row.itemCount} 条 FAQ。` : "至少填写一种语言名称，创建后可继续完善其他语言。"}
          </p>
        </div>
        <UnsavedStatusIndicator isDirty={isDirty} isSaving={pending} />
      </div>

      <div className="flex flex-wrap gap-2 border-b pb-4" role="tablist" aria-label="FAQ 分类语言">
        {faqLocales.map((locale) => {
          const hasName = Boolean(values[locale].name.trim());
          const hasDescription = Boolean(values[locale].description.trim());
          const status = hasName ? "complete" : hasDescription ? "partial" : "empty";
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
                  : "border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <span>{faqLocaleLabels[locale]}</span>
              <FaqLocaleStatusIcon status={status} active={activeLocale === locale} />
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 md:grid-cols-2" dir={activeLocale === "ar" ? "rtl" : "ltr"}>
        <label className="space-y-2 text-sm">
          <span className="font-medium">分类名称</span>
          <input
            value={current.name}
            maxLength={faqFieldLimits.categoryName}
            onChange={(event) => updateLocale("name", event.target.value)}
            className="h-10 w-full rounded-md border bg-background px-3"
          />
          <span className="block text-xs text-muted-foreground">{current.name.length}/{faqFieldLimits.categoryName}</span>
        </label>
        <label className="space-y-2 text-sm md:col-span-2">
          <span className="font-medium">分类描述</span>
          <textarea
            value={current.description}
            maxLength={faqFieldLimits.categoryDescription}
            onChange={(event) => updateLocale("description", event.target.value)}
            className="min-h-24 w-full rounded-md border bg-background px-3 py-2"
          />
          <span className="block text-xs text-muted-foreground">{current.description.length}/{faqFieldLimits.categoryDescription}</span>
        </label>
      </div>

      {row ? (
        <div className="rounded-lg border bg-muted/20 p-4 text-sm">
          <p className="font-medium">Legacy 旧内容（只读）</p>
          <p className="mt-2 text-muted-foreground">名称：{row.legacyName || "未设置"}</p>
          <p className="mt-1 whitespace-pre-wrap text-muted-foreground">描述：{row.legacyDescription || "未设置"}</p>
          {legacyAvailable ? (
            <Button type="button" size="sm" variant="outline" className="mt-3" onClick={() => setShowLegacyConfirm(true)}>
              将旧内容导入当前语言
            </Button>
          ) : null}
        </div>
      ) : null}

      <FaqCategoryAiAssistant
        aiStatus={aiStatus}
        values={values}
        legacy={{
          name: row?.legacyName || "",
          description: row?.legacyDescription || ""
        }}
        activeLocale={activeLocale}
        onApply={(nextValues) => {
          setValues(nextValues);
          dirty();
        }}
      />

      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_140px_auto]">
        <label className="space-y-2 text-sm">
          <span className="font-medium">内部 Slug</span>
          <input
            value={slug}
            maxLength={faqFieldLimits.categorySlug}
            pattern="[a-z0-9-]+"
            placeholder="shipping"
            onChange={(event) => { setSlug(event.target.value); dirty(); }}
            className="h-10 w-full rounded-md border bg-background px-3"
            dir="ltr"
          />
        </label>
        <label className="space-y-2 text-sm">
          <span className="font-medium">排序</span>
          <input
            type="number"
            value={sortOrder}
            onChange={(event) => { setSortOrder(Number(event.target.value)); dirty(); }}
            className="h-10 w-full rounded-md border bg-background px-3"
          />
        </label>
        <label className="flex items-end gap-2 pb-2 text-sm">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(event) => { setIsActive(event.target.checked); dirty(); }}
            className="h-4 w-4"
          />
          启用分类
        </label>
      </div>

      <div className="flex flex-wrap gap-3">
        <Button type="button" disabled={pending} onClick={submit}>{pending ? "保存中…" : row ? "保存分类" : "创建分类"}</Button>
        {row ? <Button type="button" variant="destructive" disabled={pending} onClick={() => onDelete(row)}>删除分类</Button> : null}
      </div>

      {showLegacyConfirm && row ? (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" role="presentation">
          <section role="alertdialog" aria-modal="true" aria-labelledby={`${source}-import-title`} className="w-full max-w-md rounded-xl border bg-background p-5 shadow-2xl">
            <h3 id={`${source}-import-title`} className="text-lg font-semibold">导入旧内容到{faqLocaleLabels[activeLocale]}？</h3>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">此操作只更新当前表单，不会立即写入数据库。现有输入将被旧内容覆盖，之后仍需点击保存。</p>
            <div className="mt-5 flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={() => setShowLegacyConfirm(false)}>取消</Button>
              <Button
                type="button"
                onClick={() => {
                  setValues((currentValues) => ({
                    ...currentValues,
                    [activeLocale]: {
                      name: row.legacyName,
                      description: row.legacyDescription
                    }
                  }));
                  dirty();
                  setShowLegacyConfirm(false);
                }}
              >
                导入到表单
              </Button>
            </div>
          </section>
        </div>
      ) : null}
    </section>
  );
}

export function FaqCategoryManager({ rows, aiStatus }: { rows: FaqCategoryEditorRow[]; aiStatus: FaqAiStatus }) {
  const router = useRouter();
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string }>();
  const [deleteRow, setDeleteRow] = useState<FaqCategoryEditorRow>();
  const [pending, startTransition] = useTransition();

  function confirmDelete() {
    if (!deleteRow) return;
    startTransition(async () => {
      const result = await deleteFaqCategoryById(deleteRow.id);
      setFeedback({ type: result.ok ? "success" : "error", message: result.message });
      if (result.ok) {
        setDeleteRow(undefined);
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-5">
      <AdminToast type={feedback?.type} message={feedback?.message} />
      <CategoryEditor aiStatus={aiStatus} onSaved={(message) => { setFeedback({ type: "success", message }); router.refresh(); }} onDelete={setDeleteRow} />
      {rows.map((row) => (
        <CategoryEditor
          key={row.id}
          row={row}
          aiStatus={aiStatus}
          onSaved={(message) => { setFeedback({ type: "success", message }); router.refresh(); }}
          onDelete={setDeleteRow}
        />
      ))}
      {deleteRow ? (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" role="presentation">
          <section role="alertdialog" aria-modal="true" aria-labelledby="faq-category-delete-title" className="w-full max-w-md rounded-xl border bg-background p-5 shadow-2xl">
            <h2 id="faq-category-delete-title" className="text-lg font-semibold">确认删除分类“{deleteRow.translations.zh.name || deleteRow.translations.en.name || deleteRow.legacyName}”？</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">分类将删除，{deleteRow.itemCount} 条 FAQ 会保留并变为未分类。此操作无法恢复。</p>
            <div className="mt-5 flex justify-end gap-3">
              <Button type="button" variant="outline" disabled={pending} onClick={() => setDeleteRow(undefined)}>取消</Button>
              <Button type="button" variant="destructive" disabled={pending} onClick={confirmDelete}>{pending ? "删除中…" : "确认删除"}</Button>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
