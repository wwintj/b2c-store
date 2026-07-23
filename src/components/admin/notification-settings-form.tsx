"use client";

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
import {
  getNotificationChannelHealth,
  type NotificationChannelHealth
} from "@/lib/settings/notification-health";

type Status = "idle" | "success" | "error" | "test-success" | "test-error";
type SaveStatus = "idle" | "success" | "error";
type LeadDiagnosticEvent = "new_message" | "product_inquiry" | "customer_ticket" | "customer_ticket_reply" | "high_priority" | "status_changed";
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

const leadNotificationGroups: Array<{
  title: string;
  description: string;
  events: Array<{ key: keyof LeadNotificationSettings["events"]; label: string; description?: string }>;
}> = [
  {
    title: "重要通知",
    description: "建议开启，避免漏掉重要客户沟通。",
    events: [
      { key: "new_message", label: "新访客留言 / 产品咨询" },
      { key: "customer_ticket_created", label: "新客户工单" },
      { key: "customer_ticket_reply", label: "客户回复工单" },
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
  { value: "customer_ticket", label: "新客户工单" },
  { value: "customer_ticket_reply", label: "客户回复工单" },
  { value: "high_priority", label: "高优先级询盘" },
  { value: "status_changed", label: "状态变化" }
];

const reasonLabels: Record<string, string> = {
  lead_notifications_disabled: "客户沟通通知总开关未启用",
  event_disabled: "该客户沟通事件未启用",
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
        ? testSuccessMessage || "测试发送成功。"
        : status === "error" || status === "test-error"
          ? message || "操作失败，请稍后重试。"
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
  if (error === "invalid_token") return "Telegram Bot Token 格式不正确。";
  if (error === "invalid_chat_id") return "Telegram Chat ID 格式不正确。";
  if (error === "invalid_admin_email") return "管理员通知邮箱格式不正确。";
  if (error === "invalid_from_email") return "发件人邮箱格式不正确。";
  if (error === "invalid_gmail_sender") return "Gmail 发件邮箱格式不正确。";
  if (error === "invalid_smtp_port") return "SMTP Port 必须是 1-65535 的数字。";
  if (error === "incomplete_telegram_config") return "启用 Telegram 前必须填写 Bot Token 和 Chat ID。";
  if (error === "incomplete_smtp_config") return "启用 SMTP 前必须填写 Host、Port、User、Password 和管理员通知邮箱。";
  if (error === "incomplete_gmail_config") return "启用 Gmail API 前必须填写 Client ID、Client Secret、Refresh Token、Sender Email 和管理员通知邮箱。";
  if (error === "missing_crypto_secret") {
    return "服务器缺少 APP_ENCRYPTION_KEY，无法保存敏感配置。请先配置后再保存。";
  }

  return error || "保存失败，请稍后重试。";
}

const notificationEvents = [
  { label: "新订单", telegram: "notifyNewOrder", email: "emailNotifyNewOrder" },
  {
    label: "客户沟通消息",
    description: "具体事件由“客户沟通通知规则”控制。",
    telegram: "notifyNewContactMessage",
    email: "emailNotifyNewContactMessage"
  },
  { label: "新用户注册", telegram: "notifyNewUserRegistration", email: "emailNotifyNewUserRegistration" },
  { label: "新商品评价", telegram: "notifyNewProductReview", email: "emailNotifyNewProductReview" },
  { label: "订单状态变化", telegram: "notifyOrderStatusChanged", email: "emailNotifyOrderStatusChanged" },
  { label: "支付状态变化", telegram: "notifyPaymentStatusChanged", email: "emailNotifyPaymentStatusChanged" },
  { label: "发货 / 履约更新", telegram: "notifyShipmentUpdated", email: "emailNotifyShipmentUpdated" }
] as const satisfies ReadonlyArray<{
  label: string;
  description?: string;
  telegram: keyof PublicNotificationSettings;
  email: keyof PublicNotificationSettings;
}>;

function ChannelStatusCard({
  title,
  status,
  description,
  healthy
}: {
  title: string;
  status: string;
  description: string;
  healthy: boolean;
}) {
  return (
    <section className="flex flex-col gap-3 rounded-md border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="font-semibold">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      <span
        className={`inline-flex w-fit rounded-full border px-3 py-1 text-xs font-semibold ${
          healthy
            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
            : "border-amber-200 bg-amber-50 text-amber-700"
        }`}
      >
        {status}
      </span>
    </section>
  );
}

function EventCheckbox({ name, defaultChecked, label }: { name: string; defaultChecked: boolean; label: string }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" name={name} value="true" defaultChecked={defaultChecked} className="h-4 w-4" />
      <span className="md:sr-only">{label}</span>
    </label>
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
  const health = getNotificationChannelHealth(settings).telegram;
  const feedback = useAdminFeedback({
    successMessage: "Telegram 设置已保存。",
    testSuccessMessage: "Telegram 测试通知发送成功。"
  });
  const markDirty = () => {
    setSaveStatus("idle");
    setHasUnsavedChanges(true);
  };

  return (
    <div className="space-y-6">
      {feedback.toast}
      <ChannelStatusCard
        title="Telegram 通道状态"
        status={health.runtimeLabel}
        description={`配置状态：${health.configurationLabel}${maskedToken ? `；Token：${maskedToken}` : ""}`}
        healthy={health.available}
      />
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
          title="启用 Telegram 通知"
          description="启用前必须保存有效的 Bot Token 和 Chat ID。"
          defaultChecked={settings.telegramEnabled}
        />
        <Field
          label="Telegram Bot Token"
          hint="保存和发送时会自动去除首尾空格；留空则保留已保存 Token。"
        >
          <span className="mb-2 block rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
            {settings.hasTelegramBotToken ? "Token 已保存。" : "Token 未保存。"}
          </span>
          <input
            name="telegramBotToken"
            type="password"
            autoComplete="off"
            placeholder={maskedToken ? "留空则保留已保存 Token" : "例如 123456:ABC..."}
            className={inputClass()}
          />
        </Field>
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
            {feedback.pending ? "保存中..." : "保存 Telegram 设置"}
          </Button>
        </div>
        <details className="rounded-md border border-red-200 bg-red-50/50 p-3 text-sm">
          <summary className="cursor-pointer font-medium text-red-700">危险操作</summary>
          <div className="mt-3">
            <ToggleField
              name="clearTelegramBotToken"
              title="清除已保存的 Telegram Bot Token"
              description="勾选后保存会移除 Token；如果同时启用通道，保存会被配置完整性校验阻止。"
              defaultChecked={false}
            />
          </div>
        </details>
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
              if (!result.ok) feedback.setMessage(result.error || "Telegram 测试通知发送失败。");
              feedback.setStatus(result.ok ? "test-success" : "test-error");
            } catch {
              feedback.setStatus("test-error");
            }
          });
        }}
      >
        <p className="rounded-md border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
          测试只使用当前已保存的 Telegram 配置，不会保存本页尚未提交的修改。
        </p>
        <Field label="测试消息内容">
          <textarea
            name="testMessage"
            defaultValue={`${settings.emailFromName} 测试通知\n\n这是一条来自网站通知设置的 Telegram 测试消息。`}
            className={textareaClass()}
          />
        </Field>
        <Button type="submit" variant="outline" disabled={feedback.testing}>
          {feedback.testing ? "发送中..." : "发送 Telegram 测试通知"}
        </Button>
      </form>
    </div>
  );
}

export function SmtpNotificationForm({ settings }: { settings: PublicNotificationSettings }) {
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const { hasUnsavedChanges, setHasUnsavedChanges } = useAdminUnsavedChanges();
  const health = getNotificationChannelHealth(settings).smtp;
  const feedback = useAdminFeedback({
    successMessage: "SMTP 设置已保存。",
    testSuccessMessage: "SMTP 测试邮件发送成功。"
  });
  const markDirty = () => {
    setSaveStatus("idle");
    setHasUnsavedChanges(true);
  };

  return (
    <div className="space-y-6">
      {feedback.toast}
      <ChannelStatusCard
        title="SMTP 通道状态"
        status={health.runtimeLabel}
        description={`配置状态：${health.configurationLabel}；密码${settings.hasSmtpPassword ? "已保存" : "未保存"}`}
        healthy={health.current && health.configured}
      />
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
          title="将 SMTP 设为当前邮件通道"
          description="启用后会切换到 SMTP；关闭备用 SMTP 不会停用当前 Gmail API。"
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
            hint="密码不会明文显示；留空则保留已保存密码。Gmail SMTP 请使用 App Password。"
          >
            <span className="mb-2 block rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
              SMTP 密码{settings.hasSmtpPassword ? "已保存" : "未保存"}。
            </span>
            <input
              name="smtpPassword"
              type="password"
              autoComplete="new-password"
              placeholder={settings.hasSmtpPassword ? "留空保留已保存密码" : "输入 SMTP 密码"}
              className={inputClass()}
            />
          </Field>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="发件人名称">
            <input name="emailFromName" defaultValue={settings.emailFromName} placeholder="站点名称" className={inputClass()} />
          </Field>
          <Field label="发件人邮箱">
            <input
              name="emailFromAddress"
              type="email"
              defaultValue={settings.emailFromAddress}
              placeholder="your@gmail.com"
              className={inputClass()}
            />
          </Field>
        </div>
        <Field label="管理员通知邮箱" hint="多个邮箱请用英文逗号分隔。">
          <input
            name="adminNotificationEmail"
            defaultValue={settings.adminNotificationEmail}
            placeholder="admin@example.com, ops@example.com"
            className={inputClass()}
          />
        </Field>
        <ToggleField
          name="smtpSecure"
          title="使用 SSL / TLS"
          description="端口 465 通常需要开启。"
          defaultChecked={settings.smtpSecure}
        />
        <div className="flex flex-wrap items-center gap-3">
          <UnsavedStatusIndicator
            isDirty={hasUnsavedChanges}
            isSaving={feedback.pending}
            saveStatus={saveStatus === "success" ? "saved" : saveStatus === "error" ? "error" : "idle"}
          />
          <Button type="submit" disabled={feedback.pending}>
            {feedback.pending ? "保存中..." : "保存 SMTP 设置"}
          </Button>
        </div>
        <details className="rounded-md border border-red-200 bg-red-50/50 p-3 text-sm">
          <summary className="cursor-pointer font-medium text-red-700">危险操作</summary>
          <div className="mt-3">
            <ToggleField
              name="clearSmtpPassword"
              title="清除已保存的 SMTP 密码"
              description="勾选后保存会移除密码；启用 SMTP 时必须先提供新密码。"
              defaultChecked={false}
            />
          </div>
        </details>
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
              if (!result.ok) feedback.setMessage(result.error || "SMTP 测试邮件发送失败。");
              feedback.setStatus(result.ok ? "test-success" : "test-error");
            } catch {
              feedback.setStatus("test-error");
            }
          });
        }}
      >
        <p className="rounded-md border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
          测试只使用当前已保存的 SMTP 配置，不会保存本页尚未提交的修改。
        </p>
        <Field label="测试收件邮箱" hint="留空则使用已保存的管理员通知邮箱。">
          <input name="testEmail" defaultValue={settings.adminNotificationEmail} className={inputClass()} />
        </Field>
        <Field label="测试邮件内容">
          <textarea
            name="testMessage"
            defaultValue={`${settings.emailFromName} 测试通知\n\n这是一条来自网站通知设置的 SMTP 测试邮件。\n如果你收到这封邮件，说明该通知渠道工作正常。`}
            className={textareaClass()}
          />
        </Field>
        <Button type="submit" variant="outline" disabled={feedback.testing}>
          {feedback.testing ? "发送中..." : "发送 SMTP 测试邮件"}
        </Button>
      </form>
    </div>
  );
}

export function GmailNotificationForm({ settings }: { settings: PublicNotificationSettings }) {
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const { hasUnsavedChanges, setHasUnsavedChanges } = useAdminUnsavedChanges();
  const health = getNotificationChannelHealth(settings).gmail;
  const feedback = useAdminFeedback({
    successMessage: "Gmail API 设置已保存。",
    testSuccessMessage: "Gmail API 测试邮件发送成功。"
  });
  const markDirty = () => {
    setSaveStatus("idle");
    setHasUnsavedChanges(true);
  };

  return (
    <div className="space-y-6">
      {feedback.toast}
      <ChannelStatusCard
        title="Gmail API 通道状态"
        status={health.runtimeLabel}
        description={`配置状态：${health.configurationLabel}；Client Secret ${settings.hasGmailClientSecret ? "已保存" : "未保存"}；Refresh Token ${settings.hasGmailRefreshToken ? "已保存" : "未保存"}`}
        healthy={health.current && health.configured}
      />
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
          title="将 Gmail API 设为当前邮件通道"
          description="启用后会切换到 Gmail API；关闭备用 Gmail API 不会停用当前 SMTP。"
          defaultChecked={settings.emailEnabled && settings.emailProvider === "gmail_api"}
        />
        <div className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
          OAuth Redirect URI：<code>/api/admin/notifications/gmail/callback</code>
          <span className="ml-2">当前支持手动填写 Refresh Token。</span>
        </div>
        <Field label="Google OAuth Client ID">
          <input name="gmailClientId" defaultValue={settings.gmailClientId} placeholder="Client ID" className={inputClass()} />
        </Field>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Google OAuth Client Secret" hint="留空则保留已保存密钥。">
            <span className="mb-2 block rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
              Client Secret {settings.hasGmailClientSecret ? "已保存" : "未保存"}。
            </span>
            <input
              name="gmailClientSecret"
              type="password"
              autoComplete="new-password"
              placeholder={settings.hasGmailClientSecret ? "留空保留已保存密钥" : "输入 Client Secret"}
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
        <Field label="Gmail Refresh Token" hint="留空则保留已保存 Refresh Token。">
          <span className="mb-2 block rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
            Refresh Token {settings.hasGmailRefreshToken ? "已保存" : "未保存"}。
            {settings.gmailConnectedAt ? ` 连接时间：${settings.gmailConnectedAt}` : ""}
          </span>
          <textarea
            name="gmailRefreshToken"
            placeholder={settings.hasGmailRefreshToken ? "留空保留已保存 Refresh Token" : "输入 Refresh Token"}
            className={textareaClass()}
          />
        </Field>
        <Field label="管理员通知邮箱" hint="多个邮箱请用英文逗号分隔；SMTP 与 Gmail API 共用此收件人列表。">
          <input
            name="adminNotificationEmail"
            defaultValue={settings.adminNotificationEmail}
            placeholder="admin@example.com, ops@example.com"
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
            {feedback.pending ? "保存中..." : "保存 Gmail API 设置"}
          </Button>
        </div>
        <details className="rounded-md border border-red-200 bg-red-50/50 p-3 text-sm">
          <summary className="cursor-pointer font-medium text-red-700">危险操作</summary>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <ToggleField
              name="clearGmailClientSecret"
              title="清除 Gmail Client Secret"
              description="勾选后保存会移除已保存密钥。"
              defaultChecked={false}
            />
            <ToggleField
              name="clearGmailRefreshToken"
              title="断开 Gmail / 清除 Refresh Token"
              description="勾选后保存会清除 Gmail API 授权。"
              defaultChecked={false}
            />
          </div>
        </details>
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
              if (!result.ok) feedback.setMessage(result.error || "Gmail API 测试邮件发送失败。");
              feedback.setStatus(result.ok ? "test-success" : "test-error");
            } catch {
              feedback.setStatus("test-error");
            }
          });
        }}
      >
        <p className="rounded-md border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
          测试只使用当前已保存的 Gmail API 配置，不会保存本页尚未提交的修改。
        </p>
        <Field label="测试收件邮箱" hint="留空则使用已保存的管理员通知邮箱。">
          <input name="testEmail" defaultValue={settings.adminNotificationEmail} className={inputClass()} />
        </Field>
        <Field label="测试邮件内容">
          <textarea
            name="testMessage"
            defaultValue={`${settings.emailFromName} 测试通知\n\n这是一条来自网站通知设置的 Gmail API 测试邮件。\n如果你收到这封邮件，说明该通知渠道工作正常。`}
            className={textareaClass()}
          />
        </Field>
        <Button type="submit" variant="outline" disabled={feedback.testing}>
          {feedback.testing ? "发送中..." : "发送 Gmail API 测试邮件"}
        </Button>
      </form>
    </div>
  );
}

export function NotificationEventsForm({ settings }: { settings: PublicNotificationSettings }) {
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const { hasUnsavedChanges, setHasUnsavedChanges } = useAdminUnsavedChanges();
  const feedback = useAdminFeedback({ successMessage: "通知事件设置已保存。" });
  const health = getNotificationChannelHealth(settings);
  const emailColumnLabel = `邮件（${health.currentEmailLabel}）`;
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
              const result = await saveNotificationEventSettings(formData);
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
        <section className="overflow-hidden rounded-md border bg-card">
          <div className="border-b p-4">
            <h2 className="text-lg font-semibold">业务事件与发送通道</h2>
            <p className="mt-1 text-sm text-muted-foreground">每个事件可独立选择 Telegram 和邮件通知。</p>
          </div>
          <div className="hidden grid-cols-[minmax(0,1fr)_140px_140px] gap-4 border-b bg-muted/40 px-4 py-3 text-xs font-semibold text-muted-foreground md:grid">
            <span>业务事件</span>
            <span>Telegram{settings.telegramEnabled ? "" : "（未启用）"}</span>
            <span>{emailColumnLabel}</span>
          </div>
          <div className="divide-y">
            {notificationEvents.map((item) => (
              <div
                key={item.telegram}
                className="grid grid-cols-2 gap-3 px-4 py-4 md:grid-cols-[minmax(0,1fr)_140px_140px] md:items-center md:gap-4"
              >
                <div className="col-span-2 md:col-span-1">
                  <p className="font-medium">{item.label}</p>
                  {"description" in item ? <p className="mt-1 text-xs text-muted-foreground">{item.description}</p> : null}
                </div>
                <EventCheckbox
                  name={item.telegram}
                  defaultChecked={Boolean(settings[item.telegram])}
                  label={settings.telegramEnabled ? "Telegram" : "Telegram（未启用）"}
                />
                <EventCheckbox name={item.email} defaultChecked={Boolean(settings[item.email])} label={emailColumnLabel} />
              </div>
            ))}
          </div>
        </section>

        <div className="flex flex-wrap items-center gap-3">
          <UnsavedStatusIndicator
            isDirty={hasUnsavedChanges}
            isSaving={feedback.pending}
            saveStatus={saveStatus === "success" ? "saved" : saveStatus === "error" ? "error" : "idle"}
          />
          <Button type="submit" disabled={feedback.pending}>
            {feedback.pending ? "保存中..." : "保存通知事件设置"}
          </Button>
        </div>
      </form>
    </div>
  );
}

export function LeadNotificationSettingsForm({
  settings,
  notificationSettings,
  health
}: {
  settings: LeadNotificationSettings;
  notificationSettings: PublicNotificationSettings;
  health: NotificationChannelHealth;
}) {
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [diagnosticResult, setDiagnosticResult] = useState<LeadDiagnosticResult | null>(null);
  const { hasUnsavedChanges, setHasUnsavedChanges } = useAdminUnsavedChanges();
  const feedback = useAdminFeedback({
    successMessage: "客户沟通通知规则已保存。",
    testSuccessMessage: "客户沟通通知诊断已完成。"
  });
  const summary = diagnosticSummary(diagnosticResult);
  const anyRuleEnabled = Object.values(settings.events).some(Boolean);
  const contactEventDisabled =
    !notificationSettings.notifyNewContactMessage
    && !notificationSettings.emailNotifyNewContactMessage;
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
        <section className="grid gap-3 md:grid-cols-3">
          <div className="rounded-md border bg-card p-4">
            <p className="text-xs text-muted-foreground">Telegram</p>
            <p className="mt-1 font-semibold">{health.telegram.available ? "可用" : health.telegram.runtimeLabel}</p>
          </div>
          <div className="rounded-md border bg-card p-4">
            <p className="text-xs text-muted-foreground">邮件</p>
            <p className="mt-1 font-semibold">
              {health.emailAvailable ? `${health.currentEmailLabel} 可用` : health.currentEmailLabel === "未启用" ? "未启用" : "配置不完整"}
            </p>
          </div>
          <div className="rounded-md border bg-card p-4">
            <p className="text-xs text-muted-foreground">通知总开关</p>
            <p className="mt-1 font-semibold">{settings.enabled ? "已启用" : "已关闭"}</p>
          </div>
        </section>

        {settings.enabled && !health.telegram.available && !health.emailAvailable ? (
          <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
            客户沟通通知已启用，但当前没有可用的 Telegram 或邮件通道。请先完成通道配置。
          </p>
        ) : null}
        {settings.enabled && anyRuleEnabled && contactEventDisabled ? (
          <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
            客户沟通规则已启用，但通知事件设置中的“客户沟通消息”在 Telegram 和邮件通道均已关闭。
          </p>
        ) : null}

        <section className="space-y-4 rounded-md border bg-card p-4">
          <div>
            <h2 className="text-lg font-semibold">客户沟通通知规则</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              选择访客留言、产品咨询和客户工单中的哪些事件需要发送管理员通知。
            </p>
          </div>
          <ToggleField
            name="enabled"
            title="启用客户沟通通知"
            description="关闭后，所有客户沟通事件都不会触发通知；各事件开关会保留。"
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
            {feedback.pending ? "保存中..." : "保存客户沟通通知规则"}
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
          <h2 className="text-lg font-semibold">客户沟通通知诊断</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            这里会使用当前已保存的客户沟通规则和通知通道配置发送一条模拟通知。不会创建真实留言或工单，也不会保存本页尚未提交的修改。如刚修改规则，请先保存后再测试。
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
          {feedback.testing ? "发送中..." : "发送模拟客户沟通通知"}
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
