"use client";

import { useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { useAdminUnsavedChanges } from "@/components/admin/unsaved-changes-provider";
import { UnsavedStatusIndicator } from "@/components/admin/unsaved-status-indicator";
import {
  generateIndexNowKeyAction,
  saveSearchEngineSubmissionSettingsAction,
  submitIndexNowUrlAction
} from "@/lib/seo/search-engine-submission-actions";
import type { SearchEngineSubmissionSettings } from "@/lib/seo/search-engine-submission-settings";

type Feedback = {
  type: "success" | "error";
  message: string;
};

type SaveStatus = "idle" | "success" | "error";

const inputClass = "h-10 w-full rounded-md border bg-background px-3 text-sm";
const textareaClass = "min-h-24 w-full rounded-md border bg-background px-3 py-2 text-sm";

function messageFor(error?: string) {
  if (error === "invalid_indexnow_key") return "IndexNow Key 只能包含字母、数字、短横线和下划线，长度为 32-64 位。";
  if (error === "invalid_site_url") return "站点 URL 无效，请先到站点 SEO 设置中配置正确域名。";
  if (error === "indexnow_disabled") return "请先启用 IndexNow。";
  if (error === "missing_indexnow_key") return "请先生成或填写 IndexNow Key。";
  if (error === "invalid_submission_url") return "提交 URL 无效，只允许当前站点的公开前台 URL。";
  if (error === "submission_failed") return "IndexNow 返回失败，请查看最近一次提交结果。";
  if (error === "network_error") return "IndexNow 请求失败，请查看最近一次提交结果。";
  return "操作失败，请稍后重试。";
}

function formatDate(value: string) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString("zh-CN", { hour12: false });
}

export function SearchEngineSubmissionForm({
  settings,
  siteUrl
}: {
  settings: SearchEngineSubmissionSettings;
  siteUrl: string;
}) {
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [indexNowKey, setIndexNowKey] = useState(settings.indexNow.key);
  const [savePending, startSaving] = useTransition();
  const [keyPending, startGeneratingKey] = useTransition();
  const [submitPending, startSubmittingUrl] = useTransition();
  const { hasUnsavedChanges, setHasUnsavedChanges } = useAdminUnsavedChanges();
  const keyFileUrl = indexNowKey ? `${siteUrl}/${indexNowKey}.txt` : "";
  const lastSubmission = settings.indexNow.lastSubmission;

  function markDirty() {
    setSaveStatus("idle");
    setHasUnsavedChanges(true);
  }

  return (
    <div className="space-y-6">
      <AdminToast type={feedback?.type} message={feedback?.message} />

      <form
        className="space-y-6"
        onChange={markDirty}
        onSubmit={(event) => {
          event.preventDefault();
          const formData = new FormData(event.currentTarget);
          setFeedback(null);
          setSaveStatus("idle");
          startSaving(async () => {
            const result = await saveSearchEngineSubmissionSettingsAction(formData);
            if (!result.ok) {
              setHasUnsavedChanges(true);
              setSaveStatus("error");
              setFeedback({ type: "error", message: messageFor(result.error) });
              return;
            }

            setHasUnsavedChanges(false);
            setSaveStatus("success");
            setFeedback({ type: "success", message: "搜索引擎验证与 IndexNow 设置已保存。" });
          });
        }}
      >
        <section className="space-y-4 rounded-xl border bg-card p-5">
          <div>
            <h2 className="text-xl font-semibold">其他搜索引擎验证</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              支持 Bing、Yandex、百度验证。可以粘贴完整 meta 标签，保存时会自动提取 content 值，不会输出 HTML 原文。
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <label className="space-y-2 text-sm">
              <span className="font-medium">Bing 验证码</span>
              <input
                name="bingVerification"
                defaultValue={settings.verification.bing}
                className={inputClass}
                placeholder='abc123，或 <meta name="msvalidate.01" content="abc123" />'
              />
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">Yandex 验证码</span>
              <input
                name="yandexVerification"
                defaultValue={settings.verification.yandex}
                className={inputClass}
                placeholder='abc123，或 <meta name="yandex-verification" content="abc123" />'
              />
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">百度验证码</span>
              <input
                name="baiduVerification"
                defaultValue={settings.verification.baidu}
                className={inputClass}
                placeholder='abc123，或 <meta name="baidu-site-verification" content="abc123" />'
              />
            </label>
          </div>
        </section>

        <section className="space-y-4 rounded-xl border bg-card p-5">
          <div>
            <h2 className="text-xl font-semibold">IndexNow 设置</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              IndexNow 可通知 Bing、Yandex 等支持的搜索引擎 URL 已新增、更新或删除。Google 仍建议通过 Search Console、Sitemap 和高质量可抓取内容管理收录。
            </p>
          </div>
          <label className="flex items-start gap-3 rounded-md border bg-muted/30 p-4 text-sm">
            <input
              type="checkbox"
              name="indexNowEnabled"
              value="true"
              defaultChecked={settings.indexNow.enabled}
              className="mt-1 h-4 w-4"
            />
            <span>
              <span className="block font-medium">启用 IndexNow</span>
              <span className="mt-1 block text-muted-foreground">启用后才会提供 Key 文件并允许手动提交 URL。</span>
            </span>
          </label>
          <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
            <label className="space-y-2 text-sm">
              <span className="font-medium">IndexNow Key</span>
              <input
                name="indexNowKey"
                value={indexNowKey}
                onChange={(event) => {
                  setIndexNowKey(event.target.value);
                  markDirty();
                }}
                className={inputClass}
                placeholder="点击生成 Key 自动创建"
              />
              <span className="block text-xs text-muted-foreground">
                只允许字母、数字、短横线和下划线，长度为 32-64 位。
              </span>
            </label>
            <button
              type="button"
              disabled={keyPending}
              onClick={() => {
                setFeedback(null);
                setSaveStatus("idle");
                startGeneratingKey(async () => {
                  const result = await generateIndexNowKeyAction();
                  if (result.key) {
                    setIndexNowKey(result.key);
                    markDirty();
                  }
                  setFeedback(result.ok
                    ? { type: "success", message: "IndexNow Key 已生成。" }
                    : { type: "error", message: messageFor(result.error) });
                });
              }}
              className="inline-flex h-10 items-center rounded-md border px-4 text-sm hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
            >
              生成 Key
            </button>
          </div>
        </section>

        <section className="space-y-3 rounded-xl border bg-card p-5">
          <h2 className="text-xl font-semibold">IndexNow Key 文件</h2>
          {keyFileUrl ? (
            <>
              <p className="font-mono text-sm break-all">{keyFileUrl}</p>
              <p className="text-sm text-muted-foreground">保存并启用 IndexNow 后，此 URL 应返回纯文本 Key。</p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">尚未生成 IndexNow Key。</p>
          )}
        </section>

        <button
          type="submit"
          disabled={savePending}
          className="inline-flex h-10 items-center rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {savePending ? "保存中..." : "保存搜索引擎与 IndexNow 设置"}
        </button>
        <UnsavedStatusIndicator
          isDirty={hasUnsavedChanges}
          isSaving={savePending}
          saveStatus={saveStatus === "success" ? "saved" : saveStatus === "error" ? "error" : "idle"}
        />
      </form>

      <section className="space-y-4 rounded-xl border bg-card p-5">
        <div>
          <h2 className="text-xl font-semibold">手动 URL 提交</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            仅支持手动提交当前站点的公开 URL，例如 /blog/article-slug 或完整站内 URL。不会在页面加载时自动提交。
          </p>
        </div>
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            const formData = new FormData(event.currentTarget);
            setFeedback(null);
            setSaveStatus("idle");
            startSubmittingUrl(async () => {
              const result = await submitIndexNowUrlAction(formData);
              setFeedback(result.ok
                ? { type: "success", message: "IndexNow URL 已提交。" }
                : { type: "error", message: messageFor(result.error) });
            });
          }}
        >
          <textarea
            name="url"
            required
            className={textareaClass}
            placeholder="/blog/article-slug"
          />
          <button
            type="submit"
            disabled={submitPending}
            className="inline-flex h-10 items-center rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitPending ? "提交中..." : "提交到 IndexNow"}
          </button>
        </form>
      </section>

      <section className="space-y-4 rounded-xl border bg-card p-5">
          <h2 className="text-xl font-semibold">最近一次提交结果</h2>
        {lastSubmission ? (
          <dl className="grid gap-3 text-sm md:grid-cols-2">
            <div>
              <dt className="font-medium text-muted-foreground">提交时间</dt>
              <dd>{formatDate(lastSubmission.submittedAt)}</dd>
            </div>
            <div>
              <dt className="font-medium text-muted-foreground">状态</dt>
              <dd className={lastSubmission.success ? "text-green-700" : "text-red-700"}>
                {lastSubmission.success ? "成功" : "失败"} / HTTP {lastSubmission.status || "-"}
              </dd>
            </div>
            <div className="md:col-span-2">
              <dt className="font-medium text-muted-foreground">URLs</dt>
              <dd className="mt-1 space-y-1 font-mono break-all">
                {lastSubmission.urls.map((url) => <p key={url}>{url}</p>)}
              </dd>
            </div>
            <div className="md:col-span-2">
              <dt className="font-medium text-muted-foreground">消息</dt>
              <dd>{lastSubmission.message || "-"}</dd>
            </div>
          </dl>
        ) : (
          <p className="rounded-md border bg-muted/20 p-5 text-sm text-muted-foreground">暂无提交记录。</p>
        )}
      </section>
    </div>
  );
}
