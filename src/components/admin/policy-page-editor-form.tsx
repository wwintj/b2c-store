"use client";

import Link from "next/link";
import { useActionState, useEffect } from "react";
import { useFormStatus } from "react-dom";
import { AdminToast } from "@/components/admin/admin-toast";
import { UnsavedStatusIndicator } from "@/components/admin/unsaved-status-indicator";
import { useAdminUnsavedChanges } from "@/components/admin/unsaved-changes-provider";
import { Button } from "@/components/ui/button";
import {
  savePolicyPage,
  type PolicyPageActionState
} from "@/lib/admin/content-page-actions";
import type { Locale } from "@/i18n/routing";

type TranslationValues = {
  locale: Locale;
  label: string;
  title: string;
  slug: string;
  content: string;
  seoTitle: string;
  focusKeyword: string;
  metaDescription: string;
  ogTitle: string;
  ogDescription: string;
  ogImageUrl: string;
};

const initialPolicyPageActionState: PolicyPageActionState = {
  status: "idle",
  message: "",
  toastId: ""
};

function SaveActions({
  isDirty,
  status,
  errorMessage
}: {
  isDirty: boolean;
  status: "idle" | "success" | "error";
  errorMessage?: string;
}) {
  const { pending } = useFormStatus();
  const displayStatus = isDirty && status === "success" ? "idle" : status;
  return (
    <div className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-background p-3 shadow-md">
      <UnsavedStatusIndicator
        isDirty={isDirty}
        isSaving={pending}
        saveStatus={displayStatus === "success" ? "saved" : displayStatus === "error" ? "error" : "idle"}
        errorMessage={displayStatus === "error" ? errorMessage : undefined}
      />
      <Button type="submit" disabled={pending}>{pending ? "保存中..." : "保存政策页面"}</Button>
    </div>
  );
}

export function PolicyPageEditorForm({
  pageKey,
  status,
  sortOrder,
  translations
}: {
  pageKey: string;
  status: string;
  sortOrder: number;
  translations: TranslationValues[];
}) {
  const [state, action] = useActionState(savePolicyPage, initialPolicyPageActionState);
  const { hasUnsavedChanges, setHasUnsavedChanges } = useAdminUnsavedChanges();

  useEffect(() => {
    if (state.status === "success") setHasUnsavedChanges(false);
  }, [setHasUnsavedChanges, state]);

  return (
    <form action={action} className="space-y-6" onChange={() => setHasUnsavedChanges(true)}>
      {state.status !== "idle" ? (
        <AdminToast key={state.toastId} type={state.status === "success" ? "success" : "error"} message={state.message} />
      ) : null}
      <input type="hidden" name="key" value={pageKey} />

      <section className="grid gap-4 rounded-md border bg-card p-4 md:grid-cols-3">
        <label className="block space-y-2 text-sm">
          <span className="font-medium">状态</span>
          <select name="status" defaultValue={status} className="h-10 w-full rounded-md border bg-background px-3">
            <option value="published">已发布</option>
            <option value="draft">草稿</option>
          </select>
        </label>
        <label className="block space-y-2 text-sm">
          <span className="font-medium">固定排序</span>
          <input value={sortOrder} readOnly className="h-10 w-full rounded-md border bg-muted px-3 text-muted-foreground" />
        </label>
        <div className="flex items-end gap-2">
          <Button asChild type="button" variant="outline"><Link href="/admin/content/legal">返回列表</Link></Button>
          {status === "published" ? (
            <Button asChild type="button" variant="ghost"><Link href={`/${pageKey}`} target="_blank">查看前台</Link></Button>
          ) : null}
        </div>
      </section>

      <div className="space-y-4">
        {translations.map((translation) => (
          <details key={translation.locale} className="rounded-md border bg-card p-4" open={translation.locale === "zh" || translation.locale === "en"}>
            <summary className="cursor-pointer text-base font-semibold">{translation.label} 内容与 SEO</summary>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <label className="block space-y-2 text-sm">
                <span className="font-medium">页面标题</span>
                <input name={`${translation.locale}Title`} defaultValue={translation.title} className="h-10 w-full rounded-md border bg-background px-3" required />
              </label>
              <label className="block space-y-2 text-sm">
                <span className="font-medium">固定 Slug</span>
                <input value={translation.slug} readOnly className="h-10 w-full rounded-md border bg-muted px-3 font-mono text-sm text-muted-foreground" />
                <span className="text-xs text-muted-foreground">固定政策路由不可修改，避免前台链接失效。</span>
              </label>
              <label className="block space-y-2 text-sm md:col-span-2">
                <span className="font-medium">正文</span>
                <textarea name={`${translation.locale}Content`} defaultValue={translation.content} className="min-h-[280px] w-full rounded-md border bg-background px-3 py-2 font-mono text-sm leading-6" required />
                <span className="text-xs text-muted-foreground">支持简单 Markdown：段落、## 标题、- 列表。</span>
              </label>
              <label className="block space-y-2 text-sm"><span className="font-medium">SEO 标题</span><input name={`${translation.locale}SeoTitle`} defaultValue={translation.seoTitle} className="h-10 w-full rounded-md border bg-background px-3" /></label>
              <label className="block space-y-2 text-sm"><span className="font-medium">焦点关键词</span><input name={`${translation.locale}FocusKeyword`} defaultValue={translation.focusKeyword} className="h-10 w-full rounded-md border bg-background px-3" /></label>
              <label className="block space-y-2 text-sm md:col-span-2"><span className="font-medium">Meta Description</span><textarea name={`${translation.locale}MetaDescription`} defaultValue={translation.metaDescription} className="min-h-20 w-full rounded-md border bg-background px-3 py-2" /><span className="text-xs text-muted-foreground">建议 120-160 字符。</span></label>
              <label className="block space-y-2 text-sm"><span className="font-medium">OG 标题</span><input name={`${translation.locale}OgTitle`} defaultValue={translation.ogTitle} className="h-10 w-full rounded-md border bg-background px-3" /></label>
              <label className="block space-y-2 text-sm"><span className="font-medium">OG 图片 URL</span><input name={`${translation.locale}OgImageUrl`} defaultValue={translation.ogImageUrl} className="h-10 w-full rounded-md border bg-background px-3" /></label>
              <label className="block space-y-2 text-sm md:col-span-2"><span className="font-medium">OG 描述</span><textarea name={`${translation.locale}OgDescription`} defaultValue={translation.ogDescription} className="min-h-20 w-full rounded-md border bg-background px-3 py-2" /></label>
            </div>
          </details>
        ))}
      </div>

      <SaveActions isDirty={hasUnsavedChanges} status={state.status} errorMessage={state.message} />
    </form>
  );
}
