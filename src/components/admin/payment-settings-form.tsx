"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import {
  savePaypalPaymentSettings,
  saveAlipayPaymentSettings,
  saveWechatPayPaymentSettings,
  testAlipayConnection,
  testWechatPayConnection,
  saveStripePaymentSettings,
  testPaypalConnection,
  testStripeConnection
} from "@/lib/settings/payment-settings-actions";
import type { PublicPaymentSettings } from "@/lib/settings/payment-settings";

type Status = "idle" | "saved" | "error" | "tested" | "test-error";

const tabs = [
  { href: "/admin/payments/stripe", label: "Stripe" },
  { href: "/admin/payments/paypal", label: "PayPal" },
  { href: "/admin/payments/alipay", label: "支付寶" },
  { href: "/admin/payments/wechat-pay", label: "微信支付" }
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
  if (error === "missing_crypto_secret") return "服務器缺少 APP_ENCRYPTION_KEY，無法保存敏感配置。請先配置後再保存。";
  if (error === "invalid_currency") return "默認幣種必須是 3 位 ISO 代碼，例如 USD。";
  if (error === "invalid_qr_code") return "二維碼圖片格式不支援或檔案過大，請上傳 jpg、png 或 webp。";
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

function ChinaPayModeFields({
  defaultMode,
  defaultEnvironment
}: {
  defaultMode: string;
  defaultEnvironment: string;
}) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <label className="space-y-2 text-sm">
        <span className="font-medium">支付模式</span>
        <select name="mode" defaultValue={defaultMode} className={inputClass()}>
          <option value="disabled">disabled</option>
          <option value="manual_qr">manual_qr</option>
          <option value="api">api</option>
        </select>
      </label>
      <label className="space-y-2 text-sm">
        <span className="font-medium">環境</span>
        <select name="environment" defaultValue={defaultEnvironment} className={inputClass()}>
          <option value="sandbox">sandbox</option>
          <option value="production">production</option>
        </select>
      </label>
    </div>
  );
}

function PaymentProofModeField({ defaultValue }: { defaultValue: string }) {
  return (
    <label className="block space-y-2 text-sm">
      <span className="font-medium">付款憑證上傳</span>
      <select name="paymentProofMode" defaultValue={defaultValue || "optional"} className={inputClass()}>
        <option value="required">必填</option>
        <option value="optional">選填</option>
        <option value="disabled">關閉</option>
      </select>
      <span className="block text-xs text-muted-foreground">
        選填時客戶可以不提交憑證，管理員仍可在訂單詳情手動確認收款。
      </span>
    </label>
  );
}

export function AlipayPaymentSettingsForm({ settings }: { settings: PublicPaymentSettings["alipay"] }) {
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
            const result = await saveAlipayPaymentSettings(formData);
            if (!result.ok) feedback.setMessage(errorText(result.error));
            feedback.setStatus(result.ok ? "saved" : "error");
          });
        }}
      >
        <Toggle name="enabled" title="啟用支付寶" defaultChecked={settings.enabled} />
        <ChinaPayModeFields defaultMode={settings.mode} defaultEnvironment={settings.environment} />
        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-2 text-sm">
            <span className="font-medium">支付寶 App ID</span>
            <input name="appId" defaultValue={settings.appId} className={inputClass()} />
          </label>
          <label className="space-y-2 text-sm">
            <span className="font-medium">默認幣種</span>
            <input name="currency" defaultValue={settings.currency} className={inputClass()} />
          </label>
        </div>
        <label className="block space-y-2 text-sm">
          <span className="font-medium">支付寶應用私鑰</span>
          {settings.hasAppPrivateKey ? <span className="block rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">已保存私鑰，留空則保留。</span> : null}
          <textarea name="appPrivateKey" className="min-h-28 w-full rounded-md border bg-background px-3 py-2" />
        </label>
        <label className="block space-y-2 text-sm">
          <span className="font-medium">支付寶公鑰</span>
          {settings.hasAlipayPublicKey ? <span className="block rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">已保存公鑰，留空則保留。</span> : null}
          <textarea name="alipayPublicKey" className="min-h-28 w-full rounded-md border bg-background px-3 py-2" />
        </label>
        <label className="block space-y-2 text-sm">
          <span className="font-medium">支付寶網關地址</span>
          <input name="gatewayUrl" defaultValue={settings.gatewayUrl} className={inputClass()} />
        </label>
        <label className="block space-y-2 text-sm">
          <span className="font-medium">支付寶收款二維碼圖片 URL</span>
          <input name="qrCodeUrl" defaultValue={settings.qrCodeUrl} className={inputClass()} />
        </label>
        <label className="block space-y-2 text-sm">
          <span className="font-medium">上傳支付寶收款二維碼</span>
          {settings.qrCodeOriginalFileName ? (
            <span className="block rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
              已保存原始文件名：{settings.qrCodeOriginalFileName}
            </span>
          ) : null}
          <input name="qrCodeFile" type="file" accept="image/jpeg,image/png,image/webp" className="w-full rounded-md border bg-background px-3 py-2 text-sm" />
          <span className="block text-xs text-muted-foreground">上傳新圖片會自動更新二維碼 URL，原始文件名會保存在支付設置中。</span>
        </label>
        <label className="block space-y-2 text-sm">
          <span className="font-medium">支付說明</span>
          <textarea name="paymentInstructions" defaultValue={settings.paymentInstructions} className="min-h-24 w-full rounded-md border bg-background px-3 py-2" />
        </label>
        <PaymentProofModeField defaultValue={settings.paymentProofMode} />
        <div className="grid gap-3 md:grid-cols-2">
          <Toggle name="clearAppPrivateKey" title="清除應用私鑰" defaultChecked={false} />
          <Toggle name="clearAlipayPublicKey" title="清除支付寶公鑰" defaultChecked={false} />
        </div>
        <p className="rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">
          manual_qr 模式會在 Checkout 顯示二維碼；api 模式僅預留配置，正式 API 支付將在後續版本接入。
        </p>
        <Button type="submit" disabled={feedback.pending}>{feedback.pending ? "保存中..." : "保存支付寶設置"}</Button>
      </form>
      <Button
        variant="outline"
        disabled={feedback.testing}
        onClick={() => {
          feedback.setStatus("idle");
          feedback.startTesting(async () => {
            const result = await testAlipayConnection();
            feedback.setMessage(result.error || "支付寶 API 測試暫未啟用。");
            feedback.setStatus(result.ok ? "tested" : "test-error");
          });
        }}
      >
        {feedback.testing ? "測試中..." : "測試支付寶配置"}
      </Button>
    </div>
  );
}

export function WechatPayPaymentSettingsForm({ settings }: { settings: PublicPaymentSettings["wechatPay"] }) {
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
            const result = await saveWechatPayPaymentSettings(formData);
            if (!result.ok) feedback.setMessage(errorText(result.error));
            feedback.setStatus(result.ok ? "saved" : "error");
          });
        }}
      >
        <Toggle name="enabled" title="啟用微信支付" defaultChecked={settings.enabled} />
        <ChinaPayModeFields defaultMode={settings.mode} defaultEnvironment={settings.environment} />
        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-2 text-sm">
            <span className="font-medium">微信支付 App ID</span>
            <input name="appId" defaultValue={settings.appId} className={inputClass()} />
          </label>
          <label className="space-y-2 text-sm">
            <span className="font-medium">商戶號 Mch ID</span>
            <input name="mchId" defaultValue={settings.mchId} className={inputClass()} />
          </label>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-2 text-sm">
            <span className="font-medium">商戶證書序列號</span>
            <input name="merchantCertificateSerial" defaultValue={settings.merchantCertificateSerial} className={inputClass()} />
          </label>
          <label className="space-y-2 text-sm">
            <span className="font-medium">默認幣種</span>
            <input name="currency" defaultValue={settings.currency} className={inputClass()} />
          </label>
        </div>
        <label className="block space-y-2 text-sm">
          <span className="font-medium">API v3 Key</span>
          {settings.hasApiV3Key ? <span className="block rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">已保存 API v3 Key，留空則保留。</span> : null}
          <input name="apiV3Key" type="password" autoComplete="new-password" className={inputClass()} />
        </label>
        <label className="block space-y-2 text-sm">
          <span className="font-medium">商戶私鑰</span>
          {settings.hasMerchantPrivateKey ? <span className="block rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">已保存商戶私鑰，留空則保留。</span> : null}
          <textarea name="merchantPrivateKey" className="min-h-28 w-full rounded-md border bg-background px-3 py-2" />
        </label>
        <label className="block space-y-2 text-sm">
          <span className="font-medium">微信支付平台證書</span>
          {settings.hasPlatformCertificate ? <span className="block rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">已保存平台證書，留空則保留。</span> : null}
          <textarea name="platformCertificate" className="min-h-28 w-full rounded-md border bg-background px-3 py-2" />
        </label>
        <label className="block space-y-2 text-sm">
          <span className="font-medium">微信收款二維碼圖片 URL</span>
          <input name="qrCodeUrl" defaultValue={settings.qrCodeUrl} className={inputClass()} />
        </label>
        <label className="block space-y-2 text-sm">
          <span className="font-medium">上傳微信收款二維碼</span>
          {settings.qrCodeOriginalFileName ? (
            <span className="block rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
              已保存原始文件名：{settings.qrCodeOriginalFileName}
            </span>
          ) : null}
          <input name="qrCodeFile" type="file" accept="image/jpeg,image/png,image/webp" className="w-full rounded-md border bg-background px-3 py-2 text-sm" />
          <span className="block text-xs text-muted-foreground">上傳新圖片會自動更新二維碼 URL，原始文件名會保存在支付設置中。</span>
        </label>
        <label className="block space-y-2 text-sm">
          <span className="font-medium">支付說明</span>
          <textarea name="paymentInstructions" defaultValue={settings.paymentInstructions} className="min-h-24 w-full rounded-md border bg-background px-3 py-2" />
        </label>
        <PaymentProofModeField defaultValue={settings.paymentProofMode} />
        <div className="grid gap-3 md:grid-cols-3">
          <Toggle name="clearApiV3Key" title="清除 API v3 Key" defaultChecked={false} />
          <Toggle name="clearMerchantPrivateKey" title="清除商戶私鑰" defaultChecked={false} />
          <Toggle name="clearPlatformCertificate" title="清除平台證書" defaultChecked={false} />
        </div>
        <p className="rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">
          manual_qr 模式會在 Checkout 顯示二維碼；api 模式僅預留配置，微信支付 API 將在後續版本接入。
        </p>
        <Button type="submit" disabled={feedback.pending}>{feedback.pending ? "保存中..." : "保存微信支付設置"}</Button>
      </form>
      <Button
        variant="outline"
        disabled={feedback.testing}
        onClick={() => {
          feedback.setStatus("idle");
          feedback.startTesting(async () => {
            const result = await testWechatPayConnection();
            feedback.setMessage(result.error || "微信支付 API 測試暫未啟用。");
            feedback.setStatus(result.ok ? "tested" : "test-error");
          });
        }}
      >
        {feedback.testing ? "測試中..." : "測試微信支付配置"}
      </Button>
    </div>
  );
}
