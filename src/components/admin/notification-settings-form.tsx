"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { useAdminUnsavedChanges } from "@/components/admin/unsaved-changes-provider";
import { UnsavedStatusIndicator } from "@/components/admin/unsaved-status-indicator";
import { Button } from "@/components/ui/button";
import {
  saveGmailNotificationSettings,
  saveLeadNotificationSettings,
  saveNotificationEventSettings,
  saveSmtpNotificationSettings,
  saveTelegramNotificationSettings,
  sendLeadNotificationDiagnostic,
  sendGmailTestNotification,
  sendSmtpTestNotification,
  sendTelegramTestNotification
} from "@/lib/settings/notification-settings-actions";
import type { PublicNotificationSettings } from "@/lib/settings/notification-settings";
import type { LeadNotificationSettings } from "@/lib/settings/lead-notification-settings";

type Status = "idle" | "success" | "error" | "test-success" | "test-error";
type SaveStatus = "idle" | "success" | "error";
type LeadDiagnosticEvent = "new_message" | "product_inquiry" | "high_priority" | "status_changed";
type LeadDiagnosticResult =
  | {
      ok: true;
      event: LeadDiagnosticEvent;
      sent: boolean;
      skipped: boolean;
      failed: boolean;
      reason?: string;
      attempted: boolean;
      channels: Array<{
        channel: "telegram" | "smtp" | "gmail";
        status: "sent" | "skipped" | "failed";
        message?: string;
        error?: string;
      }>;
    }
  | {
      ok: false;
      error: string;
    };

const notificationTabs = [
  { href: "/admin/notifications/telegram", label: "Telegram 通知" },
  { href: "/admin/notifications/smtp", label: "SMTP 通知" },
  { href: "/admin/notifications/gmail", label: "Gmail API 通知" },
  { href: "/admin/notifications/events", label: "通知事件設置" },
  { href: "/admin/notifications/leads", label: "詢盤通知規則" }
];

const leadNotificationGroups: Array<{
  title: string;
  description: string;
  events: Array<{ key: keyof LeadNotificationSettings["events"]; label: string; description?: string }>;
}> = [
  {
    title: "重要通知",
    description: "建议开启，避免漏掉重要询盘。",
    events: [
      { key: "new_message", label: "新访客留言" },
      { key: "high_priority", label: "高优先级询盘" }
    ]
  },
  {
    title: "处理过程",
    description: "这些事件适合需要完整掌握处理过程的场景，默认关闭以避免通知过多。",
    events: [
      { key: "status_changed", label: "状态变化" },
      { key: "priority_changed", label: "优先级变化" },
      { key: "follow_up_note_created", label: "新增跟进记录" },
      { key: "follow_up_note_updated", label: "编辑跟进记录" },
      { key: "follow_up_note_deleted", label: "删除跟进记录" }
    ]
  },
  {
    title: "风险操作",
    description: "适合需要关注删除、垃圾标记等高风险操作的场景。",
    events: [
      { key: "message_deleted", label: "删除留言" },
      { key: "marked_spam", label: "标记垃圾信息" }
    ]
  }
];

const leadDiagnosticEvents: Array<{ value: LeadDiagnosticEvent; label: string }> = [
  { value: "new_message", label: "新访客留言" },
  { value: "product_inquiry", label: "产品咨询样例" },
  { value: "high_priority", label: "高优先级询盘" },
  { value: "status_changed", label: "状态变化" }
];

const reasonLabels: Record<string, string> = {
  lead_notifications_disabled: "询盘通知总开关未启用",
  event_disabled: "该询盘事件未启用",
  notification_channel_skipped: "没有可用通知通道或通道被跳过",
  send_failed: "通知发送失败",
  email_disabled: "邮件通知未启用",
  telegram_disabled: "Telegram 未启用",
  missing_recipients: "缺少管理员通知邮箱",
  gmail_not_configured: "Gmail API 未配置完整",
  smtp_not_configured: "SMTP 未配置完整",
  missing_config: "通知通道配置不完整",
  telegram_failed: "Telegram 发送失败",
  telegram_timeout: "Telegram 连接超时",
  invalid_event: "测试事件无效"
};

function diagnosticReasonLabel(reason: string | undefined) {
  if (!reason) return "";
  return reasonLabels[reason] || reason;
}

function diagnosticEventLabel(event: LeadDiagnosticEvent) {
  return leadDiagnosticEvents.find((item) => item.value === event)?.label || event;
}

function channelLabel(channel: "telegram" | "smtp" | "gmail") {
  if (channel === "telegram") return "Telegram";
  if (channel === "gmail") return "Gmail API";
  return "SMTP";
}

function channelStatusLabel(status: "sent" | "skipped" | "failed") {
  if (status === "sent") return "已发送";
  if (status === "skipped") return "已跳过";
  return "失败";
}

function channelStatusClass(status: "sent" | "skipped" | "failed") {
  if (status === "sent") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (status === "skipped") return "border-slate-200 bg-slate-50 text-slate-600";
  return "border-red-200 bg-red-50 text-red-700";
}

function diagnosticSummary(result: LeadDiagnosticResult | null) {
  if (!result) return null;
  if (!result.ok) return { label: "诊断失败", className: "border-red-200 bg-red-50 text-red-700" };
  if (result.failed) return { label: "发送失败", className: "border-red-200 bg-red-50 text-red-700" };
  if (result.skipped) return { label: "已跳过", className: "border-slate-200 bg-slate-50 text-slate-600" };
  return { label: "已发送", className: "border-emerald-200 bg-emerald-50 text-emerald-700" };
}

function useAdminFeedback({
  successMessage,
  testSuccessMessage
}: {
  successMessage: string;
  testSuccessMessage?: string;
}) {
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const [testing, startTesting] = useTransition();
  const toastMessage =
    status === "success"
      ? successMessage
      : status === "test-success"
        ? testSuccessMessage || "測試發送成功。"
        : status === "error" || status === "test-error"
          ? message || "操作失敗，請稍後再試。"
          : "";

  return {
    pending,
    testing,
    startTransition,
    startTesting,
    setStatus,
    setMessage,
    toast: (
      <AdminToast
        type={status === "error" || status === "test-error" ? "error" : "success"}
        message={toastMessage}
      />
    )
  };
}

function ToggleField({
  name,
  title,
  description,
  defaultChecked
}: {
  name: string;
  title: string;
  description?: string;
  defaultChecked: boolean;
}) {
  return (
    <label className="flex items-start gap-3 rounded-md border bg-muted/30 p-4 text-sm">
      <input
        type="checkbox"
        name={name}
        value="true"
        defaultChecked={defaultChecked}
        className="mt-1 h-4 w-4"
      />
      <span className="space-y-1">
        <span className="block font-medium">{title}</span>
        {description ? <span className="block text-muted-foreground">{description}</span> : null}
      </span>
    </label>
  );
}

function Field({
  label,
  children,
  hint
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <label className="block space-y-2 text-sm">
      <span className="font-medium">{label}</span>
      {children}
      {hint ? <span className="block text-xs text-muted-foreground">{hint}</span> : null}
    </label>
  );
}

function inputClass() {
  return "h-10 w-full rounded-md border bg-background px-3";
}

function textareaClass() {
  return "min-h-24 w-full rounded-md border bg-background px-3 py-2";
}

function formErrorMessage(error: string | undefined) {
  if (error === "invalid_token") return "Telegram Bot Token 格式不正確。";
  if (error === "invalid_chat_id") return "Telegram Chat ID 格式不正確。";
  if (error === "invalid_admin_email") return "管理員通知郵箱格式不正確。";
  if (error === "invalid_from_email") return "發件人郵箱格式不正確。";
  if (error === "invalid_gmail_sender") return "Gmail 發件郵箱格式不正確。";
  if (error === "invalid_smtp_port") return "SMTP Port 必須是數字。";
  if (error === "missing_crypto_secret") {
    return "服務器缺少 APP_ENCRYPTION_KEY，無法保存敏感配置。請先配置後再保存。";
  }

  return error || "保存失敗，請稍後再試。";
}

export function NotificationSubnav() {
  const pathname = usePathname();

  return (
    <nav className="mb-6 flex flex-wrap gap-2 rounded-md border bg-card p-2 text-sm">
      {notificationTabs.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`rounded-md px-3 py-2 transition ${
              active
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function TelegramNotificationForm({
  settings,
  maskedToken
}: {
  settings: PublicNotificationSettings;
  maskedToken: string;
}) {
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const { hasUnsavedChanges, setHasUnsavedChanges } = useAdminUnsavedChanges();
  const feedback = useAdminFeedback({
    successMessage: "Telegram 設置已保存。",
    testSuccessMessage: "Telegram 測試通知發送成功。"
  });
  const markDirty = () => {
    setSaveStatus("idle");
    setHasUnsavedChanges(true);
  };

  return (
    <div className="space-y-6">
      {feedback.toast}
      <form
        className="space-y-4 rounded-md border bg-card p-4"
        onChange={markDirty}
        onSubmit={(event) => {
          event.preventDefault();
          feedback.setStatus("idle");
          setSaveStatus("idle");
          const formData = new FormData(event.currentTarget);
          feedback.startTransition(async () => {
            try {
              const result = await saveTelegramNotificationSettings(formData);
              if (!result.ok) {
                feedback.setMessage(formErrorMessage(result.error));
                setHasUnsavedChanges(true);
                setSaveStatus("error");
              } else {
                setHasUnsavedChanges(false);
                setSaveStatus("success");
              }
              feedback.setStatus(result.ok ? "success" : "error");
            } catch {
              setHasUnsavedChanges(true);
              setSaveStatus("error");
              feedback.setStatus("error");
            }
          });
        }}
      >
        <ToggleField
          name="telegramEnabled"
          title="啟用 Telegram 通知"
          description="開啟後，已啟用的 Telegram 事件會嘗試發送通知。"
          defaultChecked={settings.telegramEnabled}
        />
        <Field
          label="Telegram Bot Token"
          hint="保存和發送時會自動去除前後空格；留空則保留已保存 Token。"
        >
          {maskedToken ? (
            <span className="mb-2 block rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
              目前保存：{maskedToken}
            </span>
          ) : null}
          <input
            name="telegramBotToken"
            type="password"
            autoComplete="off"
            placeholder={maskedToken ? "留空則保留目前 Token" : "例如 123456:ABC..."}
            className={inputClass()}
          />
        </Field>
        <ToggleField
          name="clearTelegramBotToken"
          title="清除目前 Telegram Bot Token"
          description="勾選後保存會移除已保存的 Token。"
          defaultChecked={false}
        />
        <Field label="Telegram Chat ID">
          <input
            name="telegramChatId"
            defaultValue={settings.telegramChatId}
            placeholder="支持 -100xxxxxxxxxx"
            className={inputClass()}
          />
        </Field>
        <div className="flex flex-wrap items-center gap-3">
          <UnsavedStatusIndicator
            isDirty={hasUnsavedChanges}
            isSaving={feedback.pending}
            saveStatus={saveStatus === "success" ? "saved" : saveStatus === "error" ? "error" : "idle"}
          />
          <Button type="submit" disabled={feedback.pending}>
            {feedback.pending ? "保存中..." : "保存 Telegram 設置"}
          </Button>
        </div>
      </form>

      <form
        className="space-y-4 rounded-md border bg-card p-4"
        onSubmit={(event) => {
          event.preventDefault();
          feedback.setStatus("idle");
          setSaveStatus("idle");
          const formData = new FormData(event.currentTarget);
          feedback.startTesting(async () => {
            try {
              const result = await sendTelegramTestNotification(formData);
              if (!result.ok) feedback.setMessage(result.error || "Telegram 測試通知發送失敗。");
              feedback.setStatus(result.ok ? "test-success" : "test-error");
            } catch {
              feedback.setStatus("test-error");
            }
          });
        }}
      >
        <p className="rounded-md border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
          測試按鈕會使用目前已保存的 Telegram 配置，不會保存本頁未提交的修改。
        </p>
        <Field label="測試消息內容">
          <textarea
            name="testMessage"
            defaultValue={`B2C Store 测试通知\n\n这是一条来自网站通知设置的 Telegram 测试消息。`}
            className={textareaClass()}
          />
        </Field>
        <Button type="submit" variant="outline" disabled={feedback.testing}>
          {feedback.testing ? "發送中..." : "發送 Telegram 測試通知"}
        </Button>
      </form>
    </div>
  );
}

export function SmtpNotificationForm({ settings }: { settings: PublicNotificationSettings }) {
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const { hasUnsavedChanges, setHasUnsavedChanges } = useAdminUnsavedChanges();
  const feedback = useAdminFeedback({
    successMessage: "SMTP 設置已保存。",
    testSuccessMessage: "SMTP 測試郵件發送成功。"
  });
  const markDirty = () => {
    setSaveStatus("idle");
    setHasUnsavedChanges(true);
  };

  return (
    <div className="space-y-6">
      {feedback.toast}
      <form
        className="space-y-4 rounded-md border bg-card p-4"
        onChange={markDirty}
        onSubmit={(event) => {
          event.preventDefault();
          feedback.setStatus("idle");
          setSaveStatus("idle");
          const formData = new FormData(event.currentTarget);
          feedback.startTransition(async () => {
            try {
              const result = await saveSmtpNotificationSettings(formData);
              if (!result.ok) {
                feedback.setMessage(formErrorMessage(result.error));
                setHasUnsavedChanges(true);
                setSaveStatus("error");
              } else {
                setHasUnsavedChanges(false);
                setSaveStatus("success");
              }
              feedback.setStatus(result.ok ? "success" : "error");
            } catch {
              setHasUnsavedChanges(true);
              setSaveStatus("error");
              feedback.setStatus("error");
            }
          });
        }}
      >
        <ToggleField
          name="smtpEnabled"
          title="啟用 SMTP 郵件通知"
          description="保存本頁只會更新 SMTP 相關配置，不會改動 Telegram 或 Gmail API。"
          defaultChecked={settings.emailEnabled && settings.emailProvider === "smtp"}
        />
        <div className="grid gap-4 md:grid-cols-[1fr_140px]">
          <Field label="SMTP Host">
            <input name="smtpHost" defaultValue={settings.smtpHost} placeholder="smtp.gmail.com" className={inputClass()} />
          </Field>
          <Field label="SMTP Port">
            <input name="smtpPort" defaultValue={settings.smtpPort} inputMode="numeric" placeholder="465" className={inputClass()} />
          </Field>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="SMTP User">
            <input name="smtpUser" defaultValue={settings.smtpUser} placeholder="your@gmail.com" className={inputClass()} />
          </Field>
          <Field
            label="SMTP Password"
            hint="密碼不會明文顯示；留空則保留已保存密碼。Gmail 請使用 App Password。"
          >
            {settings.hasSmtpPassword ? (
              <span className="mb-2 block rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
                目前已保存 SMTP 密碼。
              </span>
            ) : null}
            <input
              name="smtpPassword"
              type="password"
              autoComplete="new-password"
              placeholder={settings.hasSmtpPassword ? "留空保留已保存密碼" : "輸入 SMTP 密碼"}
              className={inputClass()}
            />
          </Field>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="發件人名稱">
            <input name="emailFromName" defaultValue={settings.emailFromName} placeholder="B2C Store" className={inputClass()} />
          </Field>
          <Field label="發件人郵箱">
            <input
              name="emailFromAddress"
              type="email"
              defaultValue={settings.emailFromAddress}
              placeholder="your@gmail.com"
              className={inputClass()}
            />
          </Field>
        </div>
        <Field label="管理員通知郵箱" hint="多個郵箱請用英文逗號分隔。">
          <input
            name="adminNotificationEmail"
            defaultValue={settings.adminNotificationEmail}
            placeholder="admin@example.com, ops@example.com"
            className={inputClass()}
          />
        </Field>
        <div className="grid gap-3 md:grid-cols-2">
          <ToggleField
            name="smtpSecure"
            title="使用 SSL / TLS"
            description="端口 465 通常需要開啟。"
            defaultChecked={settings.smtpSecure}
          />
          <ToggleField
            name="clearSmtpPassword"
            title="清除已保存 SMTP 密碼"
            description="勾選後保存會移除已保存密碼。"
            defaultChecked={false}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <UnsavedStatusIndicator
            isDirty={hasUnsavedChanges}
            isSaving={feedback.pending}
            saveStatus={saveStatus === "success" ? "saved" : saveStatus === "error" ? "error" : "idle"}
          />
          <Button type="submit" disabled={feedback.pending}>
            {feedback.pending ? "保存中..." : "保存 SMTP 設置"}
          </Button>
        </div>
      </form>

      <form
        className="space-y-4 rounded-md border bg-card p-4"
        onSubmit={(event) => {
          event.preventDefault();
          feedback.setStatus("idle");
          setSaveStatus("idle");
          const formData = new FormData(event.currentTarget);
          feedback.startTesting(async () => {
            try {
              const result = await sendSmtpTestNotification(formData);
              if (!result.ok) feedback.setMessage(result.error || "SMTP 測試郵件發送失敗。");
              feedback.setStatus(result.ok ? "test-success" : "test-error");
            } catch {
              feedback.setStatus("test-error");
            }
          });
        }}
      >
        <p className="rounded-md border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
          測試按鈕會使用目前已保存的 SMTP 配置，不會保存本頁未提交的修改。
        </p>
        <Field label="測試收件郵箱" hint="留空則使用已保存的管理員通知郵箱。">
          <input name="testEmail" defaultValue={settings.adminNotificationEmail} className={inputClass()} />
        </Field>
        <Field label="測試郵件內容">
          <textarea
            name="testMessage"
            defaultValue={`B2C Store 测试通知\n\n这是一条来自网站通知设置的 SMTP 测试邮件。\n如果你收到这封邮件，说明该通知渠道工作正常。`}
            className={textareaClass()}
          />
        </Field>
        <Button type="submit" variant="outline" disabled={feedback.testing}>
          {feedback.testing ? "發送中..." : "發送 SMTP 測試郵件"}
        </Button>
      </form>
    </div>
  );
}

export function GmailNotificationForm({ settings }: { settings: PublicNotificationSettings }) {
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const { hasUnsavedChanges, setHasUnsavedChanges } = useAdminUnsavedChanges();
  const feedback = useAdminFeedback({
    successMessage: "Gmail API 設置已保存。",
    testSuccessMessage: "Gmail API 測試郵件發送成功。"
  });
  const markDirty = () => {
    setSaveStatus("idle");
    setHasUnsavedChanges(true);
  };

  return (
    <div className="space-y-6">
      {feedback.toast}
      <form
        className="space-y-4 rounded-md border bg-card p-4"
        onChange={markDirty}
        onSubmit={(event) => {
          event.preventDefault();
          feedback.setStatus("idle");
          setSaveStatus("idle");
          const formData = new FormData(event.currentTarget);
          feedback.startTransition(async () => {
            try {
              const result = await saveGmailNotificationSettings(formData);
              if (!result.ok) {
                feedback.setMessage(formErrorMessage(result.error));
                setHasUnsavedChanges(true);
                setSaveStatus("error");
              } else {
                setHasUnsavedChanges(false);
                setSaveStatus("success");
              }
              feedback.setStatus(result.ok ? "success" : "error");
            } catch {
              setHasUnsavedChanges(true);
              setSaveStatus("error");
              feedback.setStatus("error");
            }
          });
        }}
      >
        <ToggleField
          name="gmailEnabled"
          title="啟用 Gmail API 郵件通知"
          description="保存本頁只會更新 Gmail API 相關配置，不會改動 Telegram 或 SMTP。"
          defaultChecked={settings.emailEnabled && settings.emailProvider === "gmail_api"}
        />
        <div className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
          OAuth Redirect URI：<code>/api/admin/notifications/gmail/callback</code>
          <span className="ml-2">目前先支持手動填寫 Refresh Token。</span>
        </div>
        <Field label="Google OAuth Client ID">
          <input name="gmailClientId" defaultValue={settings.gmailClientId} placeholder="Client ID" className={inputClass()} />
        </Field>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Google OAuth Client Secret" hint="留空則保留已保存密鑰。">
            {settings.hasGmailClientSecret ? (
              <span className="mb-2 block rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
                目前已保存 Client Secret。
              </span>
            ) : null}
            <input
              name="gmailClientSecret"
              type="password"
              autoComplete="new-password"
              placeholder={settings.hasGmailClientSecret ? "留空保留已保存密鑰" : "輸入 Client Secret"}
              className={inputClass()}
            />
          </Field>
          <Field label="Gmail Sender Email">
            <input
              name="gmailSenderEmail"
              type="email"
              defaultValue={settings.gmailSenderEmail}
              placeholder="your@gmail.com"
              className={inputClass()}
            />
          </Field>
        </div>
        <Field label="Gmail Refresh Token" hint="留空則保留已保存 Refresh Token。">
          {settings.hasGmailRefreshToken ? (
            <span className="mb-2 block rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
              目前已連接 Gmail{settings.gmailSenderEmail ? `：${settings.gmailSenderEmail}` : ""}。
              {settings.gmailConnectedAt ? ` 連接時間：${settings.gmailConnectedAt}` : ""}
            </span>
          ) : null}
          <textarea
            name="gmailRefreshToken"
            placeholder={settings.hasGmailRefreshToken ? "留空保留已保存 Refresh Token" : "輸入 Refresh Token"}
            className={textareaClass()}
          />
        </Field>
        <div className="grid gap-3 md:grid-cols-2">
          <ToggleField
            name="clearGmailClientSecret"
            title="清除 Gmail Client Secret"
            description="勾選後保存會移除已保存密鑰。"
            defaultChecked={false}
          />
          <ToggleField
            name="clearGmailRefreshToken"
            title="斷開 Gmail / 清除 Refresh Token"
            description="勾選後保存會清除 Gmail API 授權。"
            defaultChecked={false}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <UnsavedStatusIndicator
            isDirty={hasUnsavedChanges}
            isSaving={feedback.pending}
            saveStatus={saveStatus === "success" ? "saved" : saveStatus === "error" ? "error" : "idle"}
          />
          <Button type="submit" disabled={feedback.pending}>
            {feedback.pending ? "保存中..." : "保存 Gmail API 設置"}
          </Button>
        </div>
      </form>

      <form
        className="space-y-4 rounded-md border bg-card p-4"
        onSubmit={(event) => {
          event.preventDefault();
          feedback.setStatus("idle");
          setSaveStatus("idle");
          const formData = new FormData(event.currentTarget);
          feedback.startTesting(async () => {
            try {
              const result = await sendGmailTestNotification(formData);
              if (!result.ok) feedback.setMessage(result.error || "Gmail API 測試郵件發送失敗。");
              feedback.setStatus(result.ok ? "test-success" : "test-error");
            } catch {
              feedback.setStatus("test-error");
            }
          });
        }}
      >
        <p className="rounded-md border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
          測試按鈕會使用目前已保存的 Gmail API 配置，不會保存本頁未提交的修改。
        </p>
        <Field label="測試收件郵箱" hint="留空則使用已保存的管理員通知郵箱。">
          <input name="testEmail" defaultValue={settings.adminNotificationEmail} className={inputClass()} />
        </Field>
        <Field label="測試郵件內容">
          <textarea
            name="testMessage"
            defaultValue={`B2C Store 测试通知\n\n这是一条来自网站通知设置的 Gmail API 测试邮件。\n如果你收到这封邮件，说明该通知渠道工作正常。`}
            className={textareaClass()}
          />
        </Field>
        <Button type="submit" variant="outline" disabled={feedback.testing}>
          {feedback.testing ? "發送中..." : "發送 Gmail API 測試郵件"}
        </Button>
      </form>
    </div>
  );
}

export function NotificationEventsForm({ settings }: { settings: PublicNotificationSettings }) {
  const feedback = useAdminFeedback({ successMessage: "通知事件設置已保存。" });

  return (
    <div className="space-y-6">
      {feedback.toast}
      <form
        className="space-y-6"
        onSubmit={(event) => {
          event.preventDefault();
          feedback.setStatus("idle");
          const formData = new FormData(event.currentTarget);
          feedback.startTransition(async () => {
            try {
              const result = await saveNotificationEventSettings(formData);
              if (!result.ok) feedback.setMessage(formErrorMessage(result.error));
              feedback.setStatus(result.ok ? "success" : "error");
            } catch {
              feedback.setStatus("error");
            }
          });
        }}
      >
        <section className="space-y-4 rounded-md border bg-card p-4">
          <h2 className="text-lg font-semibold">Telegram 事件</h2>
          <div className="grid gap-3 md:grid-cols-2">
            <ToggleField name="notifyNewOrder" title="新訂單通知" defaultChecked={settings.notifyNewOrder} />
            <ToggleField name="notifyNewContactMessage" title="新留言通知" defaultChecked={settings.notifyNewContactMessage} />
            <ToggleField name="notifyNewUserRegistration" title="新用戶註冊通知" defaultChecked={settings.notifyNewUserRegistration} />
            <ToggleField name="notifyOrderStatusChanged" title="訂單狀態變化通知" defaultChecked={settings.notifyOrderStatusChanged} />
            <ToggleField name="notifyPaymentStatusChanged" title="支付狀態變化通知" defaultChecked={settings.notifyPaymentStatusChanged} />
            <ToggleField name="notifyShipmentUpdated" title="發貨 / 履約更新通知" defaultChecked={settings.notifyShipmentUpdated} />
          </div>
        </section>

        <section className="space-y-4 rounded-md border bg-card p-4">
          <h2 className="text-lg font-semibold">郵件事件</h2>
          <div className="grid gap-3 md:grid-cols-2">
            <ToggleField name="emailNotifyNewOrder" title="新訂單郵件" defaultChecked={settings.emailNotifyNewOrder} />
            <ToggleField name="emailNotifyNewContactMessage" title="新留言郵件" defaultChecked={settings.emailNotifyNewContactMessage} />
            <ToggleField name="emailNotifyNewUserRegistration" title="新用戶註冊郵件" defaultChecked={settings.emailNotifyNewUserRegistration} />
            <ToggleField name="emailNotifyOrderStatusChanged" title="訂單狀態變化郵件" defaultChecked={settings.emailNotifyOrderStatusChanged} />
            <ToggleField name="emailNotifyPaymentStatusChanged" title="支付狀態變化郵件" defaultChecked={settings.emailNotifyPaymentStatusChanged} />
            <ToggleField name="emailNotifyShipmentUpdated" title="發貨 / 履約更新郵件" defaultChecked={settings.emailNotifyShipmentUpdated} />
          </div>
        </section>

        <Button type="submit" disabled={feedback.pending}>
          {feedback.pending ? "保存中..." : "保存通知事件設置"}
        </Button>
      </form>
    </div>
  );
}

export function LeadNotificationSettingsForm({
  settings
}: {
  settings: LeadNotificationSettings;
}) {
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [diagnosticResult, setDiagnosticResult] = useState<LeadDiagnosticResult | null>(null);
  const { hasUnsavedChanges, setHasUnsavedChanges } = useAdminUnsavedChanges();
  const feedback = useAdminFeedback({
    successMessage: "询盘通知规则已保存。",
    testSuccessMessage: "询盘通知诊断已完成。"
  });
  const summary = diagnosticSummary(diagnosticResult);
  const markDirty = () => {
    setSaveStatus("idle");
    setHasUnsavedChanges(true);
  };

  return (
    <div className="space-y-6">
      {feedback.toast}
      <form
        className="space-y-6"
        onChange={markDirty}
        onSubmit={(event) => {
          event.preventDefault();
          feedback.setStatus("idle");
          setSaveStatus("idle");
          const formData = new FormData(event.currentTarget);
          feedback.startTransition(async () => {
            try {
              const result = await saveLeadNotificationSettings(formData);
              if (!result.ok) {
                feedback.setMessage(formErrorMessage(result.error));
                setHasUnsavedChanges(true);
                setSaveStatus("error");
              } else {
                setHasUnsavedChanges(false);
                setSaveStatus("success");
              }
              feedback.setStatus(result.ok ? "success" : "error");
            } catch {
              setHasUnsavedChanges(true);
              setSaveStatus("error");
              feedback.setStatus("error");
            }
          });
        }}
      >
        <section className="space-y-4 rounded-md border bg-card p-4">
          <div>
            <h2 className="text-lg font-semibold">询盘通知规则</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              选择哪些询盘事件需要发送后台通知。通知会使用当前已配置并启用的 Telegram、SMTP 或 Gmail API 通道。
            </p>
          </div>
          <ToggleField
            name="enabled"
            title="启用询盘通知"
            description="关闭后，所有询盘事件都不会触发通知。事件开关会保留，方便后续重新启用。"
            defaultChecked={settings.enabled}
          />
        </section>

        {leadNotificationGroups.map((group) => (
          <section key={group.title} className="space-y-4 rounded-md border bg-card p-4">
            <div>
              <h3 className="font-semibold">{group.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{group.description}</p>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {group.events.map((event) => (
                <ToggleField
                  key={event.key}
                  name={event.key}
                  title={event.label}
                  description={event.description}
                  defaultChecked={settings.events[event.key]}
                />
              ))}
            </div>
          </section>
        ))}

        <div className="flex flex-wrap items-center gap-3">
          <UnsavedStatusIndicator
            isDirty={hasUnsavedChanges}
            isSaving={feedback.pending}
            saveStatus={saveStatus === "success" ? "saved" : saveStatus === "error" ? "error" : "idle"}
          />
          <Button type="submit" disabled={feedback.pending}>
            {feedback.pending ? "保存中..." : "保存询盘通知规则"}
          </Button>
        </div>
      </form>

      <form
        className="space-y-5 rounded-md border bg-card p-4"
        onSubmit={(event) => {
          event.preventDefault();
          feedback.setStatus("idle");
          feedback.setMessage("");
          setDiagnosticResult(null);
          const formData = new FormData(event.currentTarget);
          feedback.startTesting(async () => {
            try {
              const result = await sendLeadNotificationDiagnostic(formData);
              const normalized = result as LeadDiagnosticResult;
              setDiagnosticResult(normalized);
              if (!normalized.ok) {
                feedback.setMessage(diagnosticReasonLabel(normalized.error) || "询盘通知诊断失败。");
                feedback.setStatus("test-error");
              } else if (normalized.failed) {
                feedback.setMessage(diagnosticReasonLabel(normalized.reason) || "询盘通知发送失败。");
                feedback.setStatus("test-error");
              } else {
                feedback.setStatus("test-success");
              }
            } catch {
              setDiagnosticResult({ ok: false, error: "send_failed" });
              feedback.setMessage("询盘通知诊断失败，请稍后再试。");
              feedback.setStatus("test-error");
            }
          });
        }}
      >
        <div>
          <h2 className="text-lg font-semibold">询盘通知诊断</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            这里会使用当前已保存的询盘通知规则和通知通道配置发送一条模拟业务通知。不会创建真实询盘，不会保存本页未提交的修改。如刚修改规则，请先保存后再测试。
            选择“产品咨询样例”时，如留言内容仍是默认测试文本，系统会自动发送带产品上下文的样例。
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Field label="测试事件">
            <select name="event" defaultValue="new_message" className={inputClass()}>
              {leadDiagnosticEvents.map((event) => (
                <option key={event.value} value={event.value}>
                  {event.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="客户姓名">
            <input name="name" defaultValue="Test Lead" className={inputClass()} />
          </Field>
          <Field label="公司名称">
            <input name="companyName" defaultValue="Demo Company" className={inputClass()} />
          </Field>
          <Field label="邮箱">
            <input name="email" type="email" defaultValue="lead-test@example.com" className={inputClass()} />
          </Field>
          <Field label="电话">
            <input name="phone" defaultValue="+86 13800000000" className={inputClass()} />
          </Field>
          <Field label="主题">
            <input name="subject" defaultValue="Lead notification diagnostic" className={inputClass()} />
          </Field>
        </div>

        <Field label="留言内容">
          <textarea
            name="message"
            defaultValue="This is a simulated lead notification diagnostic message."
            className={textareaClass()}
          />
        </Field>

        <Button type="submit" disabled={feedback.testing}>
          {feedback.testing ? "发送中..." : "发送模拟询盘通知"}
        </Button>

        {diagnosticResult ? (
          <section className="rounded-md border bg-muted/20 p-4 text-sm">
            <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <div>
                <h3 className="font-semibold">诊断完成</h3>
                {diagnosticResult.ok ? (
                  <p className="mt-1 text-muted-foreground">事件：{diagnosticEventLabel(diagnosticResult.event)}</p>
                ) : null}
              </div>
              {summary ? (
                <span className={`inline-flex w-fit rounded-full border px-3 py-1 text-xs font-semibold ${summary.className}`}>
                  {summary.label}
                </span>
              ) : null}
            </div>

            {diagnosticResult.ok ? (
              <div className="mt-4 space-y-4">
                {diagnosticResult.reason ? (
                  <p className="rounded-md bg-background px-3 py-2 text-muted-foreground">
                    原因：{diagnosticReasonLabel(diagnosticResult.reason)}
                  </p>
                ) : null}
                <div className="space-y-2">
                  <h4 className="font-semibold">通道结果</h4>
                  {diagnosticResult.channels.length ? (
                    <div className="grid gap-2">
                      {diagnosticResult.channels.map((channel) => {
                        const reason = diagnosticReasonLabel(channel.error || channel.message);
                        return (
                          <div key={`${channel.channel}-${channel.status}`} className="flex flex-col gap-2 rounded-md border bg-background p-3 md:flex-row md:items-center md:justify-between">
                            <div className="font-medium">{channelLabel(channel.channel)}</div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${channelStatusClass(channel.status)}`}>
                                {channelStatusLabel(channel.status)}
                              </span>
                              {reason ? <span className="text-xs text-muted-foreground">{reason}</span> : null}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="rounded-md bg-background px-3 py-2 text-muted-foreground">没有通道被尝试。通常是总开关或事件开关关闭。</p>
                  )}
                </div>
              </div>
            ) : (
              <p className="mt-4 rounded-md bg-background px-3 py-2 text-muted-foreground">
                原因：{diagnosticReasonLabel(diagnosticResult.error)}
              </p>
            )}
          </section>
        ) : null}
      </form>
    </div>
  );
}
