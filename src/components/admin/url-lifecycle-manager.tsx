"use client";

import { useMemo, useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import {
  deleteUrlLifecycleRule,
  saveUrlLifecycleRule,
  toggleUrlLifecycleRule
} from "@/lib/seo/url-lifecycle-actions";
import {
  urlLifecycleActionLabels,
  type UrlLifecycleAction,
  type UrlLifecycleRule
} from "@/lib/seo/url-lifecycle-types";

type Feedback = {
  type: "success" | "error";
  message: string;
};

const inputClass = "h-10 w-full rounded-md border bg-background px-3 text-sm";
const textareaClass = "min-h-20 w-full rounded-md border bg-background px-3 py-2 text-sm";

const errorMessages: Record<string, string> = {
  action_invalid: "請選擇有效的 URL 處理方式。",
  source_path_invalid: "Source Path 無效，不能使用 /admin、/api、/_next、/uploads、sitemap、robots 等系統路徑。",
  source_path_duplicate: "Source Path 已存在规则，请编辑原规则或更换路径。",
  target_path_invalid: "Target Path 無效，重定向目標必須是站內相對路徑，且不能是系統路徑。",
  source_target_same: "Source Path 不能和 Target Path 相同。",
  redirect_loop: "檢測到簡單循環重定向，請調整目標路徑。",
  not_found: "规则不存在或已被删除。"
};

function actionDescription(action: UrlLifecycleAction) {
  if (action === "permanent_redirect") return "301";
  if (action === "temporary_redirect") return "307";
  if (action === "gone") return "410";
  return "404";
}

function formatDate(value: string) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString("zh-Hant", { hour12: false });
}

function messageFor(error?: string) {
  return error ? errorMessages[error] || "操作失敗，請檢查表單後再試。" : "操作失敗，請稍後再試。";
}

function blogCanonicalWarning(path: string) {
  return path.startsWith("/zh/blog/")
    ? "当前站点中文 Blog canonical 通常为 /blog/{slug}，该 /zh/blog/... 规则可能是历史错误规则，请人工确认。"
    : "";
}

export function UrlLifecycleManager({ rules }: { rules: UrlLifecycleRule[] }) {
  const [editingRule, setEditingRule] = useState<UrlLifecycleRule | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [pending, startTransition] = useTransition();
  const sortedRules = useMemo(
    () => [...rules].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [rules]
  );

  return (
    <div className="space-y-6">
      <AdminToast type={feedback?.type} message={feedback?.message} />

      <section className="rounded-xl border bg-card p-5">
        <div className="mb-5 space-y-2">
          <h2 className="text-xl font-semibold">
            {editingRule ? "编辑 URL Lifecycle 规则" : "新增 URL Lifecycle 规则"}
          </h2>
          <p className="text-sm leading-6 text-muted-foreground">
            用于处理旧 URL、删除页面和 slug 变更。多语言页面请为每个语言路径分别新增规则，例如 /blog/old 与 /en/blog/old。
          </p>
        </div>
        <form
          key={editingRule?.id || "new"}
          className="grid gap-4 lg:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            const formData = new FormData(event.currentTarget);
            setFeedback(null);
            startTransition(async () => {
              const result = await saveUrlLifecycleRule(formData);
              if (!result.ok) {
                setFeedback({ type: "error", message: messageFor(result.error) });
                return;
              }
              setEditingRule(null);
              setFeedback({ type: "success", message: "URL Lifecycle 規則已保存。" });
            });
          }}
        >
          <input type="hidden" name="id" defaultValue={editingRule?.id || ""} />
          <label className="flex items-start gap-3 rounded-md border bg-muted/20 p-4 text-sm lg:col-span-2">
            <input
              type="checkbox"
              name="enabled"
              value="true"
              defaultChecked={editingRule?.enabled ?? true}
              className="mt-1 h-4 w-4"
            />
            <span>
              <span className="block font-medium">启用规则</span>
              <span className="mt-1 block text-muted-foreground">禁用後前台不再匹配此 URL 規則。</span>
            </span>
          </label>
          <label className="space-y-2 text-sm">
            <span className="font-medium">Source Path</span>
            <input
              name="sourcePath"
              required
              defaultValue={editingRule?.sourcePath || ""}
              className={inputClass}
              placeholder="/old-url"
            />
            <span className="block text-xs text-muted-foreground">只保存 pathname，query/hash 會被移除。</span>
          </label>
          <label className="space-y-2 text-sm">
            <span className="font-medium">Action</span>
            <select name="action" defaultValue={editingRule?.action || "permanent_redirect"} className={inputClass}>
              <option value="permanent_redirect">Permanent Redirect（301）</option>
              <option value="temporary_redirect">Temporary Redirect（307）</option>
              <option value="gone">Gone（410）</option>
              <option value="not_found">Not Found（404）</option>
            </select>
          </label>
          <label className="space-y-2 text-sm">
            <span className="font-medium">Target Path</span>
            <input
              name="targetPath"
              defaultValue={editingRule?.targetPath || ""}
              className={inputClass}
              placeholder="/new-url"
            />
            <span className="block text-xs text-muted-foreground">Redirect 必填；Gone / Not Found 可留空。第一版只支持站內相對路徑。</span>
          </label>
          <label className="space-y-2 text-sm">
            <span className="font-medium">Note</span>
            <textarea
              name="note"
              defaultValue={editingRule?.note || ""}
              className={textareaClass}
              placeholder="例如：舊文章 slug 已改名"
            />
          </label>
          <div className="flex flex-wrap gap-3 lg:col-span-2">
            <button
              type="submit"
              disabled={pending}
              className="inline-flex h-10 items-center rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pending ? "保存中..." : editingRule ? "保存修改" : "新增規則"}
            </button>
            {editingRule ? (
              <button
                type="button"
                onClick={() => setEditingRule(null)}
                className="inline-flex h-10 items-center rounded-md border px-5 text-sm hover:bg-muted"
              >
                取消编辑
              </button>
            ) : null}
          </div>
        </form>
      </section>

      <section className="rounded-xl border bg-card p-5">
        <div className="mb-5 space-y-2">
          <h2 className="text-xl font-semibold">現有規則</h2>
          <p className="text-sm text-muted-foreground">
            Source Path 使用 exact match。请不要把已删除页面都重定向到首页，除非首页确实是最匹配的新目的地。
          </p>
        </div>
        {sortedRules.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-sm">
              <thead className="border-b text-left text-muted-foreground">
                <tr>
                  <th className="py-3 pr-4">狀態</th>
                  <th className="py-3 pr-4">Source</th>
                  <th className="py-3 pr-4">Action</th>
                  <th className="py-3 pr-4">Target</th>
                  <th className="py-3 pr-4">Note</th>
                  <th className="py-3 pr-4">Updated</th>
                  <th className="py-3 text-right">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {sortedRules.map((rule) => {
                  const sourceWarning = blogCanonicalWarning(rule.sourcePath);
                  const targetWarning = rule.targetPath ? blogCanonicalWarning(rule.targetPath) : "";
                  return (
                  <tr key={rule.id} className={rule.enabled ? "" : "text-muted-foreground"}>
                    <td className="py-3 pr-4">
                      <span className={`rounded-full px-2 py-1 text-xs ${rule.enabled ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-600"}`}>
                        {rule.enabled ? "启用" : "停用"}
                      </span>
                    </td>
                    <td className="py-3 pr-4">
                      <code className="font-mono">{rule.sourcePath}</code>
                      {sourceWarning ? <span className="mt-1 block max-w-xs rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-xs leading-5 text-amber-800">{sourceWarning}</span> : null}
                    </td>
                    <td className="py-3 pr-4">
                      {urlLifecycleActionLabels[rule.action]} ({actionDescription(rule.action)})
                    </td>
                    <td className="py-3 pr-4">
                      <code className="font-mono">{rule.targetPath || "-"}</code>
                      {targetWarning ? <span className="mt-1 block max-w-xs rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-xs leading-5 text-amber-800">{targetWarning}</span> : null}
                    </td>
                    <td className="max-w-xs py-3 pr-4">{rule.note || "-"}</td>
                    <td className="py-3 pr-4">{formatDate(rule.updatedAt)}</td>
                    <td className="py-3">
                      <div className="flex justify-end gap-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setEditingRule(rule)}
                          className="rounded-md border px-3 py-1.5 hover:bg-muted"
                        >
                          编辑
                        </button>
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => {
                            setFeedback(null);
                            startTransition(async () => {
                              const result = await toggleUrlLifecycleRule(rule.id);
                              setFeedback(result.ok
                                ? { type: "success", message: rule.enabled ? "规则已停用。" : "规则已启用。" }
                                : { type: "error", message: messageFor(result.error) });
                            });
                          }}
                          className="rounded-md border px-3 py-1.5 hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {rule.enabled ? "停用" : "启用"}
                        </button>
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => {
                            if (!window.confirm(`确定删除规则 ${rule.sourcePath}？`)) return;
                            setFeedback(null);
                            startTransition(async () => {
                              const result = await deleteUrlLifecycleRule(rule.id);
                              setFeedback(result.ok
                                ? { type: "success", message: "URL Lifecycle 规则已删除。" }
                                : { type: "error", message: messageFor(result.error) });
                            });
                          }}
                          className="rounded-md border border-red-200 px-3 py-1.5 text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          删除
                        </button>
                      </div>
                    </td>
                  </tr>
                );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rounded-md border bg-muted/20 p-5 text-sm text-muted-foreground">暫無 URL Lifecycle 規則。</p>
        )}
      </section>
    </div>
  );
}
