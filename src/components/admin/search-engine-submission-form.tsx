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
  if (error === "invalid_indexnow_key") return "IndexNow key 只能包含字母、数字、短横線和下劃線，長度 32-64 位。";
  if (error === "invalid_site_url") return "Site URL 無效，請先到 SEO 設置中配置正確站點域名。";
  if (error === "indexnow_disabled") return "請先啟用 IndexNow。";
  if (error === "missing_indexnow_key") return "請先生成或填寫 IndexNow key。";
  if (error === "invalid_submission_url") return "提交 URL 無效，只允許當前站點的公開前台 URL。";
  if (error === "submission_failed") return "IndexNow 返回失敗，請查看最近一次提交結果。";
  if (error === "network_error") return "IndexNow 請求失敗，請查看最近一次提交結果。";
  return "操作失敗，請稍後再試。";
}

function formatDate(value: string) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString("zh-Hant", { hour12: false });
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
            setFeedback({ type: "success", message: "Search Engine Submission 設置已保存。" });
          });
        }}
      >
        <section className="space-y-4 rounded-xl border bg-card p-5">
          <div>
            <h2 className="text-xl font-semibold">Search Engine Verification</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              支持 Bing、Yandex、百度驗證。可以粘貼完整 meta tag，保存時會自動提取 content 值，不會輸出 HTML 原文。
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <label className="space-y-2 text-sm">
              <span className="font-medium">Bing verification code</span>
              <input
                name="bingVerification"
                defaultValue={settings.verification.bing}
                className={inputClass}
                placeholder='abc123，或 <meta name="msvalidate.01" content="abc123" />'
              />
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">Yandex verification code</span>
              <input
                name="yandexVerification"
                defaultValue={settings.verification.yandex}
                className={inputClass}
                placeholder='abc123，或 <meta name="yandex-verification" content="abc123" />'
              />
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">Baidu verification code</span>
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
            <h2 className="text-xl font-semibold">IndexNow Settings</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              IndexNow 可用於通知 Bing、Yandex 等支持的搜索引擎 URL 已新增、更新或刪除。Google 仍建議通過 Search Console、sitemap 和高質量可抓取內容管理收錄。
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
              <span className="block font-medium">Enable IndexNow</span>
              <span className="mt-1 block text-muted-foreground">啟用後才會提供 key file 並允許手動提交 URL。</span>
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
                placeholder="點擊 Generate Key 自動生成"
              />
              <span className="block text-xs text-muted-foreground">
                只允許字母、數字、短橫線和下劃線，長度 32-64 位。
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
                    ? { type: "success", message: "IndexNow key 已生成。" }
                    : { type: "error", message: messageFor(result.error) });
                });
              }}
              className="inline-flex h-10 items-center rounded-md border px-4 text-sm hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
            >
              Generate Key
            </button>
          </div>
        </section>

        <section className="space-y-3 rounded-xl border bg-card p-5">
          <h2 className="text-xl font-semibold">IndexNow Key File</h2>
          {keyFileUrl ? (
            <>
              <p className="font-mono text-sm break-all">{keyFileUrl}</p>
              <p className="text-sm text-muted-foreground">保存並啟用 IndexNow 後，此 URL 應返回純文本 key。</p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">尚未生成 IndexNow key。</p>
          )}
        </section>

        <button
          type="submit"
          disabled={savePending}
          className="inline-flex h-10 items-center rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {savePending ? "保存中..." : "保存 Search Engine 設置"}
        </button>
        <UnsavedStatusIndicator
          isDirty={hasUnsavedChanges}
          isSaving={savePending}
          saveStatus={saveStatus === "success" ? "saved" : saveStatus === "error" ? "error" : "idle"}
        />
      </form>

      <section className="space-y-4 rounded-xl border bg-card p-5">
        <div>
          <h2 className="text-xl font-semibold">Manual Submit</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            第一版只支持手動提交當前站點的公開 URL，例如 /blog/article-slug 或完整站內 URL。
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
        <h2 className="text-xl font-semibold">最近一次提交結果</h2>
        {lastSubmission ? (
          <dl className="grid gap-3 text-sm md:grid-cols-2">
            <div>
              <dt className="font-medium text-muted-foreground">Submitted at</dt>
              <dd>{formatDate(lastSubmission.submittedAt)}</dd>
            </div>
            <div>
              <dt className="font-medium text-muted-foreground">Status</dt>
              <dd className={lastSubmission.success ? "text-green-700" : "text-red-700"}>
                {lastSubmission.success ? "Success" : "Failed"} / HTTP {lastSubmission.status || "-"}
              </dd>
            </div>
            <div className="md:col-span-2">
              <dt className="font-medium text-muted-foreground">URLs</dt>
              <dd className="mt-1 space-y-1 font-mono break-all">
                {lastSubmission.urls.map((url) => <p key={url}>{url}</p>)}
              </dd>
            </div>
            <div className="md:col-span-2">
              <dt className="font-medium text-muted-foreground">Message</dt>
              <dd>{lastSubmission.message || "-"}</dd>
            </div>
          </dl>
        ) : (
          <p className="rounded-md border bg-muted/20 p-5 text-sm text-muted-foreground">暫無提交記錄。</p>
        )}
      </section>
    </div>
  );
}
