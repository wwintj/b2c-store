"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { UnsavedStatusIndicator } from "@/components/admin/unsaved-status-indicator";
import { useAdminUnsavedChanges } from "@/components/admin/unsaved-changes-provider";
import { Button } from "@/components/ui/button";
import {
  saveAlipayPaymentSettings,
  savePaypalPaymentSettings,
  saveStripePaymentSettings,
  saveWechatPayPaymentSettings,
  testPaypalConnection,
  testStripeConnection
} from "@/lib/settings/payment-settings-actions";
import type { PublicPaymentSettings } from "@/lib/settings/payment-settings";
import type { PaymentMethodHealth } from "@/lib/settings/store-health";

type ActionResult = { ok: boolean; error?: string };
type SaveAction = (formData: FormData) => Promise<ActionResult>;
type Status = "idle" | "saved" | "error" | "tested" | "test-error";

const tabs = [
  { href: "/admin/payments", label: "支付概览" },
  { href: "/admin/payments/stripe", label: "Stripe" },
  { href: "/admin/payments/paypal", label: "PayPal" },
  { href: "/admin/payments/alipay", label: "支付宝" },
  { href: "/admin/payments/wechat-pay", label: "微信支付" }
];

const fieldClass = "h-10 w-full rounded-md border bg-background px-3";
const textareaClass = "min-h-28 w-full rounded-md border bg-background px-3 py-2";

function errorText(error?: string) {
  if (error === "missing_crypto_secret") return "服务器缺少 APP_ENCRYPTION_KEY，无法保存敏感配置。";
  if (error === "invalid_currency") return "支付币种必须是系统支持的币种。";
  if (error === "invalid_qr_code") return "二维码格式不支持或文件过大，请上传 jpg、png 或 webp。";
  if (error === "incomplete_stripe_config") return "启用 Stripe 前必须填写 Publishable Key 和 Secret Key。";
  if (error === "incomplete_paypal_config") return "启用 PayPal 前必须填写 Client ID 和 Client Secret。";
  if (error === "incomplete_alipay_manual_config") return "启用支付宝前必须提供二维码、支付说明和合法币种。";
  if (error === "incomplete_wechat_manual_config") return "启用微信支付前必须提供二维码、支付说明和合法币种。";
  if (error === "unsupported_payment_mode") return "该支付方式的 API 模式尚未开放，请使用手动二维码模式或先关闭支付方式。";
  return error || "保存失败，请稍后重试。";
}

function toastMessage(status: Status, message: string) {
  if (status === "saved") return "支付设置已保存。";
  if (status === "tested") return "连接测试成功。";
  if (status === "error" || status === "test-error") return message || "操作失败，请稍后重试。";
  return "";
}

function usePaymentForm(source: string) {
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const [testing, startTesting] = useTransition();
  const [isDirty, setIsDirty] = useState(false);
  const router = useRouter();
  const { setUnsavedChangesSource } = useAdminUnsavedChanges();

  useEffect(() => () => setUnsavedChangesSource(source, false), [setUnsavedChangesSource, source]);

  const setDirty = (dirty: boolean) => {
    setIsDirty(dirty);
    setUnsavedChangesSource(source, dirty);
  };

  const submit = (form: HTMLFormElement, action: SaveAction) => {
    setStatus("idle");
    startTransition(async () => {
      try {
        const result = await action(new FormData(form));
        if (result.ok) {
          setDirty(false);
          router.refresh();
        }
        else setMessage(errorText(result.error));
        setStatus(result.ok ? "saved" : "error");
      } catch {
        setMessage("支付设置保存失败，请稍后重试。");
        setStatus("error");
      }
    });
  };

  const test = (action: () => Promise<ActionResult>) => {
    setStatus("idle");
    startTesting(async () => {
      try {
        const result = await action();
        if (!result.ok) setMessage(errorText(result.error));
        setStatus(result.ok ? "tested" : "test-error");
      } catch {
        setMessage("连接测试失败，请稍后重试。");
        setStatus("test-error");
      }
    });
  };

  return { status, message, pending, testing, isDirty, setDirty, submit, test };
}

function Toggle({ name, title, defaultChecked, description }: { name: string; title: string; defaultChecked: boolean; description?: string }) {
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

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block space-y-2 text-sm"><span className="font-medium">{label}</span>{children}</label>;
}

function SavedSecret({ saved, label }: { saved: boolean; label: string }) {
  return saved ? <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">已保存 {label}，留空将保留现有值。</p> : null;
}

function HealthPanel({ health }: { health: PaymentMethodHealth }) {
  const good = health.available;
  return (
    <section className={`rounded-lg border p-4 ${good ? "border-emerald-200 bg-emerald-50/60" : "bg-card"}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-sm text-muted-foreground">通道状态</p><h2 className="text-lg font-semibold">{health.status}</h2></div>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-full border bg-background px-2.5 py-1">配置：{health.configurationLabel}</span>
          <span className="rounded-full border bg-background px-2.5 py-1">模式：{health.mode}</span>
          <span className="rounded-full border bg-background px-2.5 py-1">币种：{health.currency}</span>
        </div>
      </div>
      {health.issues.length ? <ul className="mt-3 space-y-1 text-sm text-amber-800">{health.issues.map((issue) => <li key={issue}>• {issue}</li>)}</ul> : null}
    </section>
  );
}

function Feedback({ feedback }: { feedback: ReturnType<typeof usePaymentForm> }) {
  return (
    <>
      <AdminToast type={feedback.status === "error" || feedback.status === "test-error" ? "error" : "success"} message={toastMessage(feedback.status, feedback.message)} />
      <UnsavedStatusIndicator isDirty={feedback.isDirty} isSaving={feedback.pending} saveStatus={feedback.status === "saved" ? "saved" : feedback.status === "error" ? "error" : "idle"} errorMessage={feedback.message} />
    </>
  );
}

function SaveButton({ pending, label }: { pending: boolean; label: string }) {
  return <Button type="submit" disabled={pending}>{pending ? "保存中..." : label}</Button>;
}

function ChinaModeFields({ defaultMode, defaultEnvironment }: { defaultMode: string; defaultEnvironment: string }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Field label="支付模式"><select name="mode" defaultValue={defaultMode} className={fieldClass}><option value="disabled">关闭</option><option value="manual_qr">手动二维码</option><option value="api">API（尚未开放）</option></select></Field>
      <Field label="运行环境"><select name="environment" defaultValue={defaultEnvironment} className={fieldClass}><option value="sandbox">沙箱环境</option><option value="production">正式环境</option></select></Field>
    </div>
  );
}

function ProofMode({ defaultValue }: { defaultValue: string }) {
  return <Field label="付款凭证"><select name="paymentProofMode" defaultValue={defaultValue || "optional"} className={fieldClass}><option value="required">必填</option><option value="optional">选填</option><option value="disabled">关闭</option></select></Field>;
}

export function PaymentSubnav() {
  const pathname = usePathname();
  return (
    <nav aria-label="支付设置" className="mb-6 flex flex-wrap gap-2 rounded-md border bg-card p-2 text-sm">
      {tabs.map((tab) => {
        const active = pathname === tab.href;
        return <Link key={tab.href} href={tab.href} aria-current={active ? "page" : undefined} className={`rounded-md px-3 py-2 ${active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>{tab.label}</Link>;
      })}
    </nav>
  );
}

export function StripePaymentSettingsForm({ settings, health }: { settings: PublicPaymentSettings["stripe"]; health: PaymentMethodHealth }) {
  const feedback = usePaymentForm("stripe-payment-settings");
  return (
    <div className="space-y-5">
      <HealthPanel health={health} />
      <Feedback feedback={feedback} />
      <form className="space-y-5 rounded-lg border bg-card p-4" onChange={() => feedback.setDirty(true)} onSubmit={(event) => { event.preventDefault(); feedback.submit(event.currentTarget, saveStripePaymentSettings); }}>
        <Toggle name="enabled" title="启用 Stripe" defaultChecked={settings.enabled} description="仅在必要配置完整时才能启用。" />
        <div className="grid gap-4 md:grid-cols-2"><Field label="运行模式"><select name="mode" defaultValue={settings.mode} className={fieldClass}><option value="test">测试环境</option><option value="live">正式环境</option></select></Field><Field label="支付币种"><input name="currency" defaultValue={settings.currency} className={fieldClass} /></Field></div>
        <Field label="Stripe Publishable Key"><input name="publishableKey" defaultValue={settings.publishableKey} className={fieldClass} /></Field>
        <Field label="Stripe Secret Key"><SavedSecret saved={settings.hasSecretKey} label="Secret Key" /><input name="secretKey" type="password" autoComplete="new-password" className={fieldClass} /></Field>
        <Field label="Stripe Webhook Secret"><SavedSecret saved={settings.hasWebhookSecret} label="Webhook Secret" /><input name="webhookSecret" type="password" autoComplete="new-password" className={fieldClass} /></Field>
        <SaveButton pending={feedback.pending} label="保存 Stripe 设置" />
        <details className="rounded-md border bg-muted/20 p-3"><summary className="cursor-pointer text-sm font-medium">危险操作</summary><div className="mt-3 grid gap-3 md:grid-cols-2"><Toggle name="clearSecretKey" title="清除 Secret Key" defaultChecked={false} /><Toggle name="clearWebhookSecret" title="清除 Webhook Secret" defaultChecked={false} /></div></details>
      </form>
      <section className="space-y-3 rounded-lg border bg-card p-4"><h2 className="font-semibold">测试连接</h2><p className="text-sm text-muted-foreground">测试只使用当前已保存配置，不保存本页尚未提交的修改。</p><Button type="button" variant="outline" disabled={feedback.testing} onClick={() => feedback.test(testStripeConnection)}>{feedback.testing ? "测试中..." : "测试 Stripe 连接"}</Button></section>
    </div>
  );
}

export function PaypalPaymentSettingsForm({ settings, health }: { settings: PublicPaymentSettings["paypal"]; health: PaymentMethodHealth }) {
  const feedback = usePaymentForm("paypal-payment-settings");
  return (
    <div className="space-y-5">
      <HealthPanel health={health} /><Feedback feedback={feedback} />
      <form className="space-y-5 rounded-lg border bg-card p-4" onChange={() => feedback.setDirty(true)} onSubmit={(event) => { event.preventDefault(); feedback.submit(event.currentTarget, savePaypalPaymentSettings); }}>
        <Toggle name="enabled" title="启用 PayPal" defaultChecked={settings.enabled} description="仅在必要配置完整时才能启用。" />
        <div className="grid gap-4 md:grid-cols-2"><Field label="运行模式"><select name="mode" defaultValue={settings.mode} className={fieldClass}><option value="sandbox">沙箱环境</option><option value="live">正式环境</option></select></Field><Field label="支付币种"><input name="currency" defaultValue={settings.currency} className={fieldClass} /></Field></div>
        <Field label="PayPal Client ID"><input name="clientId" defaultValue={settings.clientId} className={fieldClass} /></Field>
        <Field label="PayPal Client Secret"><SavedSecret saved={settings.hasClientSecret} label="Client Secret" /><input name="clientSecret" type="password" autoComplete="new-password" className={fieldClass} /></Field>
        <SaveButton pending={feedback.pending} label="保存 PayPal 设置" />
        <details className="rounded-md border bg-muted/20 p-3"><summary className="cursor-pointer text-sm font-medium">危险操作</summary><div className="mt-3"><Toggle name="clearClientSecret" title="清除 Client Secret" defaultChecked={false} /></div></details>
      </form>
      <section className="space-y-3 rounded-lg border bg-card p-4"><h2 className="font-semibold">测试连接</h2><p className="text-sm text-muted-foreground">测试只使用当前已保存配置，不保存本页尚未提交的修改。</p><Button type="button" variant="outline" disabled={feedback.testing} onClick={() => feedback.test(testPaypalConnection)}>{feedback.testing ? "测试中..." : "测试 PayPal 连接"}</Button></section>
    </div>
  );
}

export function AlipayPaymentSettingsForm({ settings, health }: { settings: PublicPaymentSettings["alipay"]; health: PaymentMethodHealth }) {
  const feedback = usePaymentForm("alipay-payment-settings");
  return (
    <div className="space-y-5">
      <HealthPanel health={health} /><Feedback feedback={feedback} />
      <form className="space-y-5 rounded-lg border bg-card p-4" onChange={() => feedback.setDirty(true)} onSubmit={(event) => { event.preventDefault(); feedback.submit(event.currentTarget, saveAlipayPaymentSettings); }}>
        <Toggle name="enabled" title="启用支付宝" defaultChecked={settings.enabled} description="当前只有手动二维码模式可用。" />
        <ChinaModeFields defaultMode={settings.mode} defaultEnvironment={settings.environment} />
        {settings.mode === "api" ? <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">API 模式当前仅保留配置字段，尚未接入真实支付流程。</p> : null}
        <div className="grid gap-4 md:grid-cols-2"><Field label="App ID"><input name="appId" defaultValue={settings.appId} className={fieldClass} /></Field><Field label="支付币种"><input name="currency" defaultValue={settings.currency} className={fieldClass} /></Field></div>
        <Field label="应用私钥"><SavedSecret saved={settings.hasAppPrivateKey} label="应用私钥" /><textarea name="appPrivateKey" className={textareaClass} /></Field>
        <Field label="支付宝公钥"><SavedSecret saved={settings.hasAlipayPublicKey} label="支付宝公钥" /><textarea name="alipayPublicKey" className={textareaClass} /></Field>
        <Field label="网关地址"><input name="gatewayUrl" defaultValue={settings.gatewayUrl} className={fieldClass} /></Field>
        <Field label="二维码 URL"><input name="qrCodeUrl" defaultValue={settings.qrCodeUrl} className={fieldClass} /></Field>
        {settings.qrCodeUrl ? <p className="text-xs text-muted-foreground">已保存二维码：{settings.qrCodeOriginalFileName || settings.qrCodeUrl}</p> : null}
        <Field label="上传二维码"><input name="qrCodeFile" type="file" accept="image/jpeg,image/png,image/webp" className="w-full rounded-md border bg-background px-3 py-2 text-sm" /></Field>
        <Field label="支付说明"><textarea name="paymentInstructions" defaultValue={settings.paymentInstructions} className={textareaClass} /></Field>
        <ProofMode defaultValue={settings.paymentProofMode} />
        <SaveButton pending={feedback.pending} label="保存支付宝设置" />
        <details className="rounded-md border bg-muted/20 p-3"><summary className="cursor-pointer text-sm font-medium">危险操作</summary><div className="mt-3 grid gap-3 md:grid-cols-2"><Toggle name="clearAppPrivateKey" title="清除应用私钥" defaultChecked={false} /><Toggle name="clearAlipayPublicKey" title="清除支付宝公钥" defaultChecked={false} /></div></details>
      </form>
      <section className="rounded-lg border bg-card p-4"><h2 className="font-semibold">功能状态</h2><p className="mt-2 text-sm text-muted-foreground">API 连接测试尚未开放。手动二维码配置将在保存后用于结账流程。</p></section>
    </div>
  );
}

export function WechatPayPaymentSettingsForm({ settings, health }: { settings: PublicPaymentSettings["wechatPay"]; health: PaymentMethodHealth }) {
  const feedback = usePaymentForm("wechat-payment-settings");
  return (
    <div className="space-y-5">
      <HealthPanel health={health} /><Feedback feedback={feedback} />
      <form className="space-y-5 rounded-lg border bg-card p-4" onChange={() => feedback.setDirty(true)} onSubmit={(event) => { event.preventDefault(); feedback.submit(event.currentTarget, saveWechatPayPaymentSettings); }}>
        <Toggle name="enabled" title="启用微信支付" defaultChecked={settings.enabled} description="当前只有手动二维码模式可用。" />
        <ChinaModeFields defaultMode={settings.mode} defaultEnvironment={settings.environment} />
        {settings.mode === "api" ? <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">API 模式当前仅保留配置字段，尚未接入真实支付流程。</p> : null}
        <div className="grid gap-4 md:grid-cols-2"><Field label="App ID"><input name="appId" defaultValue={settings.appId} className={fieldClass} /></Field><Field label="Mch ID"><input name="mchId" defaultValue={settings.mchId} className={fieldClass} /></Field><Field label="商户证书序列号"><input name="merchantCertificateSerial" defaultValue={settings.merchantCertificateSerial} className={fieldClass} /></Field><Field label="支付币种"><input name="currency" defaultValue={settings.currency} className={fieldClass} /></Field></div>
        <Field label="API v3 Key"><SavedSecret saved={settings.hasApiV3Key} label="API v3 Key" /><input name="apiV3Key" type="password" autoComplete="new-password" className={fieldClass} /></Field>
        <Field label="商户私钥"><SavedSecret saved={settings.hasMerchantPrivateKey} label="商户私钥" /><textarea name="merchantPrivateKey" className={textareaClass} /></Field>
        <Field label="平台证书"><SavedSecret saved={settings.hasPlatformCertificate} label="平台证书" /><textarea name="platformCertificate" className={textareaClass} /></Field>
        <Field label="二维码 URL"><input name="qrCodeUrl" defaultValue={settings.qrCodeUrl} className={fieldClass} /></Field>
        {settings.qrCodeUrl ? <p className="text-xs text-muted-foreground">已保存二维码：{settings.qrCodeOriginalFileName || settings.qrCodeUrl}</p> : null}
        <Field label="上传二维码"><input name="qrCodeFile" type="file" accept="image/jpeg,image/png,image/webp" className="w-full rounded-md border bg-background px-3 py-2 text-sm" /></Field>
        <Field label="支付说明"><textarea name="paymentInstructions" defaultValue={settings.paymentInstructions} className={textareaClass} /></Field>
        <ProofMode defaultValue={settings.paymentProofMode} />
        <SaveButton pending={feedback.pending} label="保存微信支付设置" />
        <details className="rounded-md border bg-muted/20 p-3"><summary className="cursor-pointer text-sm font-medium">危险操作</summary><div className="mt-3 grid gap-3 md:grid-cols-3"><Toggle name="clearApiV3Key" title="清除 API v3 Key" defaultChecked={false} /><Toggle name="clearMerchantPrivateKey" title="清除商户私钥" defaultChecked={false} /><Toggle name="clearPlatformCertificate" title="清除平台证书" defaultChecked={false} /></div></details>
      </form>
      <section className="rounded-lg border bg-card p-4"><h2 className="font-semibold">功能状态</h2><p className="mt-2 text-sm text-muted-foreground">API 连接测试尚未开放。手动二维码配置将在保存后用于结账流程。</p></section>
    </div>
  );
}
