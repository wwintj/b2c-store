"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import {
  savePaypalPaymentSettings,
  saveStripePaymentSettings,
  testPaypalConnection,
  testStripeConnection
} from "@/lib/settings/payment-settings-actions";
import type { PublicPaymentSettings } from "@/lib/settings/payment-settings";

type Status = "idle" | "saved" | "error" | "tested" | "test-error";

const tabs = [
  { href: "/admin/payments/stripe", label: "Stripe" },
  { href: "/admin/payments/paypal", label: "PayPal" }
];

function inputClass() {
  return "h-10 w-full rounded-md border bg-background px-3";
}

function Toggle({
  name,
  title,
  defaultChecked,
  description
}: {
  name: string;
  title: string;
  defaultChecked: boolean;
  description?: string;
}) {
  return (
    <label className="flex items-start gap-3 rounded-md border bg-muted/30 p-4 text-sm">
      <input type="checkbox" name={name} value="true" defaultChecked={defaultChecked} className="mt-1 h-4 w-4" />
      <span>
        <span className="block font-medium">{title}</span>
        {description ? <span className="block text-muted-foreground">{description}</span> : null}
      </span>
    </label>
  );
}

function useFeedback() {
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const [testing, startTesting] = useTransition();

  return {
    status,
    message,
    setStatus,
    setMessage,
    pending,
    testing,
    startTransition,
    startTesting
  };
}

function messageFor(status: Status, message: string) {
  if (status === "saved") return "支付設置已保存。";
  if (status === "tested") return "連線測試成功。";
  if (status === "error" || status === "test-error") return message || "操作失敗，請稍後再試。";
  return "";
}

function errorText(error?: string) {
  if (error === "missing_crypto_secret") return "服務器缺少加密密鑰，無法保存敏感配置。";
  if (error === "invalid_currency") return "默認幣種必須是 3 位 ISO 代碼，例如 USD。";
  return error || "保存失敗，請稍後再試。";
}

export function PaymentSubnav() {
  const pathname = usePathname();

  return (
    <nav className="mb-6 flex flex-wrap gap-2 rounded-md border bg-card p-2 text-sm">
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          className={`rounded-md px-3 py-2 ${
            pathname === tab.href
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}

export function StripePaymentSettingsForm({ settings }: { settings: PublicPaymentSettings["stripe"] }) {
  const feedback = useFeedback();

  return (
    <div className="space-y-6">
      <AdminToast
        type={feedback.status === "error" || feedback.status === "test-error" ? "error" : "success"}
        message={messageFor(feedback.status, feedback.message)}
      />
      <form
        className="space-y-4 rounded-md border bg-card p-4"
        onSubmit={(event) => {
          event.preventDefault();
          feedback.setStatus("idle");
          const formData = new FormData(event.currentTarget);
          feedback.startTransition(async () => {
            const result = await saveStripePaymentSettings(formData);
            if (!result.ok) feedback.setMessage(errorText(result.error));
            feedback.setStatus(result.ok ? "saved" : "error");
          });
        }}
      >
        <Toggle name="enabled" title="啟用 Stripe" defaultChecked={settings.enabled} />
        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-2 text-sm">
            <span className="font-medium">模式</span>
            <select name="mode" defaultValue={settings.mode} className={inputClass()}>
              <option value="test">test</option>
              <option value="live">live</option>
            </select>
          </label>
          <label className="space-y-2 text-sm">
            <span className="font-medium">默認幣種</span>
            <input name="currency" defaultValue={settings.currency} className={inputClass()} />
          </label>
        </div>
        <label className="block space-y-2 text-sm">
          <span className="font-medium">Stripe Publishable Key</span>
          <input name="publishableKey" defaultValue={settings.publishableKey} className={inputClass()} />
        </label>
        <label className="block space-y-2 text-sm">
          <span className="font-medium">Stripe Secret Key</span>
          {settings.hasSecretKey ? <span className="block rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">已保存 Secret Key，留空則保留。</span> : null}
          <input name="secretKey" type="password" autoComplete="new-password" className={inputClass()} />
        </label>
        <label className="block space-y-2 text-sm">
          <span className="font-medium">Stripe Webhook Secret</span>
          {settings.hasWebhookSecret ? <span className="block rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">已保存 Webhook Secret，留空則保留。</span> : null}
          <input name="webhookSecret" type="password" autoComplete="new-password" className={inputClass()} />
        </label>
        <div className="grid gap-3 md:grid-cols-2">
          <Toggle name="clearSecretKey" title="清除 Secret Key" defaultChecked={false} />
          <Toggle name="clearWebhookSecret" title="清除 Webhook Secret" defaultChecked={false} />
        </div>
        <Button type="submit" disabled={feedback.pending}>{feedback.pending ? "保存中..." : "保存 Stripe 設置"}</Button>
      </form>
      <Button
        variant="outline"
        disabled={feedback.testing}
        onClick={() => {
          feedback.setStatus("idle");
          feedback.startTesting(async () => {
            const result = await testStripeConnection();
            if (!result.ok) feedback.setMessage(result.error || "Stripe 測試失敗。");
            feedback.setStatus(result.ok ? "tested" : "test-error");
          });
        }}
      >
        {feedback.testing ? "測試中..." : "測試 Stripe 連線"}
      </Button>
    </div>
  );
}

export function PaypalPaymentSettingsForm({ settings }: { settings: PublicPaymentSettings["paypal"] }) {
  const feedback = useFeedback();

  return (
    <div className="space-y-6">
      <AdminToast
        type={feedback.status === "error" || feedback.status === "test-error" ? "error" : "success"}
        message={messageFor(feedback.status, feedback.message)}
      />
      <form
        className="space-y-4 rounded-md border bg-card p-4"
        onSubmit={(event) => {
          event.preventDefault();
          feedback.setStatus("idle");
          const formData = new FormData(event.currentTarget);
          feedback.startTransition(async () => {
            const result = await savePaypalPaymentSettings(formData);
            if (!result.ok) feedback.setMessage(errorText(result.error));
            feedback.setStatus(result.ok ? "saved" : "error");
          });
        }}
      >
        <Toggle name="enabled" title="啟用 PayPal" defaultChecked={settings.enabled} />
        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-2 text-sm">
            <span className="font-medium">模式</span>
            <select name="mode" defaultValue={settings.mode} className={inputClass()}>
              <option value="sandbox">sandbox</option>
              <option value="live">live</option>
            </select>
          </label>
          <label className="space-y-2 text-sm">
            <span className="font-medium">默認幣種</span>
            <input name="currency" defaultValue={settings.currency} className={inputClass()} />
          </label>
        </div>
        <label className="block space-y-2 text-sm">
          <span className="font-medium">PayPal Client ID</span>
          <input name="clientId" defaultValue={settings.clientId} className={inputClass()} />
        </label>
        <label className="block space-y-2 text-sm">
          <span className="font-medium">PayPal Client Secret</span>
          {settings.hasClientSecret ? <span className="block rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">已保存 Client Secret，留空則保留。</span> : null}
          <input name="clientSecret" type="password" autoComplete="new-password" className={inputClass()} />
        </label>
        <Toggle name="clearClientSecret" title="清除 Client Secret" defaultChecked={false} />
        <Button type="submit" disabled={feedback.pending}>{feedback.pending ? "保存中..." : "保存 PayPal 設置"}</Button>
      </form>
      <Button
        variant="outline"
        disabled={feedback.testing}
        onClick={() => {
          feedback.setStatus("idle");
          feedback.startTesting(async () => {
            const result = await testPaypalConnection();
            if (!result.ok) feedback.setMessage(result.error || "PayPal 測試失敗。");
            feedback.setStatus(result.ok ? "tested" : "test-error");
          });
        }}
      >
        {feedback.testing ? "測試中..." : "測試 PayPal 連線"}
      </Button>
    </div>
  );
}
