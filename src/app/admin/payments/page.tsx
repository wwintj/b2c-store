import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { PaymentSubnav } from "@/components/admin/payment-settings-form";
import { getPaymentSettings, toPublicPaymentSettings } from "@/lib/settings/payment-settings";

export default async function AdminPaymentsPage() {
  const settings = toPublicPaymentSettings(await getPaymentSettings());
  const cards = [
    {
      title: "Stripe",
      href: "/admin/payments/stripe",
      enabled: settings.stripe.enabled,
      configured: settings.stripe.hasSecretKey && settings.stripe.publishableKey
    },
    {
      title: "PayPal",
      href: "/admin/payments/paypal",
      enabled: settings.paypal.enabled,
      configured: settings.paypal.clientId && settings.paypal.hasClientSecret
    },
    {
      title: "支付寶",
      href: "/admin/payments/alipay",
      enabled: settings.alipay.enabled,
      configured: settings.alipay.mode === "manual_qr" ? Boolean(settings.alipay.qrCodeUrl) : Boolean(settings.alipay.appId)
    },
    {
      title: "微信支付",
      href: "/admin/payments/wechat-pay",
      enabled: settings.wechatPay.enabled,
      configured: settings.wechatPay.mode === "manual_qr" ? Boolean(settings.wechatPay.qrCodeUrl) : Boolean(settings.wechatPay.appId && settings.wechatPay.mchId)
    }
  ];

  return (
    <AdminShell title="支付設置" description="配置 Stripe Checkout 和 PayPal Orders v2。" callbackUrl="/admin/payments">
      <PaymentSubnav />
      <div className="grid gap-4 md:grid-cols-2">
        {cards.map((card) => (
          <section key={card.href} className="rounded-md border bg-card p-5">
            <h2 className="text-lg font-semibold">{card.title}</h2>
            <p className="mt-3 text-sm text-muted-foreground">狀態：{card.enabled ? "已啟用" : "未啟用"}</p>
            <p className="mt-1 text-sm text-muted-foreground">配置：{card.configured ? "已配置" : "未配置"}</p>
            <Link className="mt-5 inline-flex rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground" href={card.href}>
              進入設置
            </Link>
          </section>
        ))}
      </div>
    </AdminShell>
  );
}
