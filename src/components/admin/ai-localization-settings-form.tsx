"use client";

import { useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import {
  saveAiLocalizationSettings,
  testAiLocalizationConnection
} from "@/lib/settings/ai-localization-settings-actions";
import type { PublicAiLocalizationSettings } from "@/lib/settings/ai-localization-settings";

export function AiLocalizationSettingsForm({
  settings
}: {
  settings: PublicAiLocalizationSettings;
}) {
  const [pending, startTransition] = useTransition();
  const [testPending, startTestTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [clearKey, setClearKey] = useState(false);

  function onSubmit(formData: FormData) {
    formData.set("enabled", formData.get("enabled") ? "true" : "false");
    formData.set("clearDeepseekApiKey", clearKey ? "true" : "false");
    setFeedback(null);
    startTransition(async () => {
      try {
        const result = await saveAiLocalizationSettings(formData);
        setFeedback(result.ok
          ? { type: "success", message: "AI 内容生成设置已保存。" }
          : { type: "error", message: result.error || "AI 内容生成设置保存失败，请稍后再试。" });
        if (result.ok) setClearKey(false);
      } catch {
        setFeedback({ type: "error", message: "AI 内容生成设置保存失败，请稍后再试。" });
      }
    });
  }

  function testConnection() {
    const requestId = crypto.randomUUID();
    const formData = new FormData();
    formData.set("clientRequestId", requestId);
    setFeedback(null);
    startTestTransition(async () => {
      try {
        const result = await testAiLocalizationConnection(formData);
        setFeedback(result.ok
          ? { type: "success", message: `${result.message} 请求 ID：${result.requestId}` }
          : { type: "error", message: `${result.error} 错误码：${result.code}。请求 ID：${result.requestId}` });
      } catch (error) {
        if (process.env.NODE_ENV !== "production") {
          console.error("[product-ai-localization-client] connection test failed", {
            requestId,
            errorName: error instanceof Error ? error.name : "UnknownError"
          });
        }
        setFeedback({
          type: "error",
          message: `AI 连接测试未能正常完成，请刷新页面后重试。请求 ID：${requestId}`
        });
      }
    });
  }

  return (
    <form action={onSubmit} className="space-y-6 rounded-md border bg-card p-6">
      <AdminToast type={feedback?.type} message={feedback?.message} />
      <div>
        <h2 className="text-lg font-semibold">DeepSeek AI 内容生成</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          使用 DeepSeek 为博客、产品、分类、媒体 SEO 和邮件订阅文案生成多语言草稿。AI 生成结果需要人工确认后再应用，默认不会覆盖已有内容。
        </p>
      </div>

      <label className="flex items-center gap-3 rounded-md border bg-background p-3 text-sm">
        <input type="checkbox" name="enabled" defaultChecked={settings.deepseek.enabled} />
        <span>
          <span className="block font-medium">启用 DeepSeek AI 内容生成</span>
          <span className="text-muted-foreground">启用后，博客、产品、分类、媒体 SEO 与邮件订阅等模块可以生成多语言和 SEO 草稿。</span>
        </span>
      </label>

      <div className="grid gap-4 md:grid-cols-2">
        <label className="space-y-2 text-sm">
          <span className="font-medium">DeepSeek API Key</span>
          <input
            name="deepseekApiKey"
            type="password"
            placeholder={settings.deepseek.hasApiKey ? "留空保留已保存 API Key" : "sk-..."}
            className="h-10 w-full rounded-md border bg-background px-3"
            disabled={clearKey}
          />
          <span className="block text-xs text-muted-foreground">
            {settings.deepseek.hasApiKey ? `当前已保存：${settings.deepseek.apiKeyPreview || "已加密保存"}` : "尚未保存 API Key。"}
            {" "}保存时会自动去除前后空格；留空则保留已保存 Key。
          </span>
        </label>

        <label className="space-y-2 text-sm">
          <span className="font-medium">模型</span>
          <select name="model" defaultValue={settings.deepseek.model} className="h-10 w-full rounded-md border bg-background px-3">
            <option value="deepseek-v4-flash">deepseek-v4-flash</option>
            <option value="deepseek-v4-pro">deepseek-v4-pro</option>
          </select>
        </label>

        <label className="space-y-2 text-sm md:col-span-2">
          <span className="font-medium">Base URL</span>
          <input name="baseUrl" defaultValue={settings.deepseek.baseUrl} className="h-10 w-full rounded-md border bg-background px-3" />
          <span className="block text-xs text-muted-foreground">默认：https://api.deepseek.com</span>
        </label>

        <label className="space-y-2 text-sm md:col-span-2">
          <span className="font-medium">术语表 / 需保留的术语</span>
          <textarea
            name="glossary"
            defaultValue={settings.deepseek.glossary}
            rows={8}
            className="w-full rounded-md border bg-background px-3 py-2"
            placeholder="例如：品牌名、产品型号、行业术语、固定译法。"
          />
          <span className="block text-xs text-muted-foreground">
            填写品牌名、产品型号、行业术语和固定译法，每行一项或按现有格式填写。
          </span>
        </label>
      </div>

      {settings.deepseek.hasApiKey ? (
        <label className="flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <input type="checkbox" checked={clearKey} onChange={(event) => setClearKey(event.target.checked)} />
          清空已保存 DeepSeek API Key
        </label>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending || testPending}>
          {pending ? "保存中..." : "保存 AI 内容生成设置"}
        </Button>
        <Button type="button" variant="outline" disabled={pending || testPending} onClick={testConnection}>
          {testPending ? "测试中..." : "测试 DeepSeek 连接"}
        </Button>
        <span className="text-xs text-muted-foreground">连接测试使用已保存设置和最小 JSON 请求，不会发送产品正文。修改配置后请先保存。</span>
      </div>
    </form>
  );
}
