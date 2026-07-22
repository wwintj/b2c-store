import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { PaymentSubnav } from "@/components/admin/payment-settings-form";
import { getCurrencySettings } from "@/lib/settings/currency-settings";
import { getPaymentSettings, toPublicPaymentSettings } from "@/lib/settings/payment-settings";
import { getPaymentMethodHealth } from "@/lib/settings/store-health";

const paymentLinks = {
  stripe: "/admin/payments/stripe",
  paypal: "/admin/payments/paypal",
  alipay: "/admin/payments/alipay",
  wechatPay: "/admin/payments/wechat-pay"
} as const;

export default async function AdminPaymentsPage() {
  const [settings, currencies] = await Promise.all([
    getPaymentSettings().then(toPublicPaymentSettings),
    getCurrencySettings()
  ]);
  const methods = (Object.keys(paymentLinks) as Array<keyof typeof paymentLinks>).map((key) =>
    getPaymentMethodHealth(key, settings, currencies)
  );
  const available = methods.filter((method) => method.available).length;
  const enabled = methods.filter((method) => method.enabled).length;
  const configured = methods.filter((method) => method.configured).length;
  const needsAttention = methods.filter((method) => method.enabled && !method.available).length;
  const issues = methods.flatMap((method) => method.issues.map((issue) => `${method.label}：${issue}`));

  return (
    <AdminShell title="支付设置" description="查看支付方式状态，并分别配置 Stripe、PayPal、支付宝和微信支付。" callbackUrl="/admin/payments">
      <PaymentSubnav />
      <p className="mb-4 rounded-md border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800">已启用不等于可用。只有已启用、配置完整且模式受支持的通道才会计入可用支付方式。</p>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[{ label: "可用支付方式", value: available }, { label: "已启用支付方式", value: enabled }, { label: "配置完整", value: configured }, { label: "需要处理", value: needsAttention }].map((item) => (
          <section key={item.label} className="rounded-lg border bg-card p-3"><p className="text-xs text-muted-foreground">{item.label}</p><p className="mt-1 text-xl font-semibold">{item.value} / 4</p></section>
        ))}
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {methods.map((method) => (
          <section key={method.key} className="rounded-lg border bg-card p-5">
            <div className="flex items-start justify-between gap-3"><h2 className="text-lg font-semibold">{method.label}</h2><span className="rounded-full border bg-muted px-2.5 py-1 text-xs">{method.status}</span></div>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-muted-foreground">配置状态</dt><dd className="font-medium">{method.configurationLabel}</dd></div>
              <div><dt className="text-muted-foreground">运行状态</dt><dd className="font-medium">{method.enabled ? "已启用" : "未启用"}</dd></div>
              <div><dt className="text-muted-foreground">模式 / 环境</dt><dd className="font-medium">{method.mode} / {method.environment}</dd></div>
              <div><dt className="text-muted-foreground">币种</dt><dd className="font-medium">{method.currency}</dd></div>
            </dl>
            <Link className="mt-5 inline-flex rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted" href={paymentLinks[method.key]}>进入设置</Link>
          </section>
        ))}
      </div>

      <section className="mt-5 rounded-lg border bg-card p-5">
        <h2 className="font-semibold">支付健康问题</h2>
        {issues.length ? <ul className="mt-3 space-y-2 text-sm text-amber-800">{issues.map((issue) => <li key={issue}>• {issue}</li>)}</ul> : <p className="mt-2 text-sm text-muted-foreground">当前未发现支付配置问题。</p>}
      </section>
    </AdminShell>
  );
}
