import Link from "next/link";
import { unstable_noStore as noStore } from "next/cache";
import { AdminShell } from "@/components/admin-shell";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { getEmailSubscriberStats } from "@/lib/admin/email-subscription";
import { prisma } from "@/lib/prisma";
import { getCartSettings } from "@/lib/settings/cart-settings";
import { getCurrencySettings } from "@/lib/settings/currency-settings";
import { getEmailSubscriptionSettings } from "@/lib/settings/email-subscription-settings";
import { getPaymentSettings, toPublicPaymentSettings } from "@/lib/settings/payment-settings";
import { getShippingSettings } from "@/lib/settings/shipping-settings";
import { getStoreHealth } from "@/lib/settings/store-health";
import { getTaxSettings } from "@/lib/settings/tax-settings";

const paymentLinks = {
  stripe: "/admin/payments/stripe",
  paypal: "/admin/payments/paypal",
  alipay: "/admin/payments/alipay",
  wechatPay: "/admin/payments/wechat-pay"
} as const;

async function getMarketingSummary() {
  const now = new Date();
  try {
    const [activeCoupons, subscribers] = await Promise.all([
      prisma.coupon.count({
        where: {
          isActive: true,
          AND: [
            { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
            { OR: [{ endsAt: null }, { endsAt: { gte: now } }] }
          ]
        }
      }),
      getEmailSubscriberStats()
    ]);
    return { activeCoupons, confirmedSubscribers: subscribers.confirmed };
  } catch {
    return { activeCoupons: 0, confirmedSubscribers: 0 };
  }
}

function SettingLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="inline-flex rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted">{children}</Link>;
}

export default async function AdminStoreSettingsPage() {
  noStore();
  await requireSuperAdmin("/admin/store-settings");
  const [cart, payments, currencies, shipping, tax, subscription, marketing] = await Promise.all([
    getCartSettings(),
    getPaymentSettings().then(toPublicPaymentSettings),
    getCurrencySettings(),
    getShippingSettings(),
    getTaxSettings(),
    getEmailSubscriptionSettings(),
    getMarketingSummary()
  ]);
  const health = getStoreHealth({ cart, payments, currencies, shipping, tax });

  return (
    <AdminShell title="商店概览" description="查看销售模式、支付方式、货币、配送、税费和营销功能的当前状态。" callbackUrl="/admin/store-settings">
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <section className="rounded-lg border bg-card p-3"><p className="text-xs text-muted-foreground">销售模式</p><p className="mt-1 text-lg font-semibold">{cart.enabled ? "商城销售已启用" : "展示 / 询盘模式"}</p><p className="mt-1 text-xs text-muted-foreground">统一控制价格、会员、购物车和购买按钮</p></section>
          <section className="rounded-lg border bg-card p-3"><p className="text-xs text-muted-foreground">可用支付方式</p><p className="mt-1 text-xl font-semibold">可用 {health.availablePaymentCount} / 4</p><p className="mt-1 text-xs text-muted-foreground">已启用不等于可用</p></section>
          <section className="rounded-lg border bg-card p-3"><p className="text-xs text-muted-foreground">默认显示币种</p><p className="mt-1 text-xl font-semibold">{currencies.defaultCurrency}</p><p className="mt-1 text-xs text-muted-foreground">已启用 {currencies.enabledCurrencies.length} 种币种</p></section>
          <section className="rounded-lg border bg-card p-3"><p className="text-xs text-muted-foreground">结账配置</p><p className="mt-1 text-sm font-semibold">配送：{shipping.enabled ? "已启用" : "已关闭"} · 税费：{tax.enabled ? "已启用" : "已关闭"}</p><p className="mt-1 text-xs text-muted-foreground">配送规则 {shipping.countryRates.length} 条 · 税率规则 {tax.countryRates.length} 条</p></section>
        </div>

        <section className="rounded-lg border bg-card p-5">
          <h2 className="text-lg font-semibold">配置健康检查</h2>
          {health.issues.length ? <ul className="mt-3 space-y-2 text-sm text-amber-800">{health.issues.map((issue) => <li key={issue}>• {issue}</li>)}</ul> : <p className="mt-2 text-sm text-emerald-700">当前未发现商店结账配置问题。</p>}
        </section>

        <section className="rounded-lg border bg-card p-5">
          <h2 className="text-lg font-semibold">销售与结账</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{["购物车状态", "价格显示", "会员入口", "购买按钮"].map((label) => <div key={label} className="rounded-md border bg-muted/20 p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 font-medium">{cart.enabled ? "已启用" : "已关闭"}</p></div>)}</div>
          <p className="mt-3 text-sm text-muted-foreground">以上功能由“购物车设置”统一控制。关闭不会删除商品价格或订单数据。</p>
          <div className="mt-4 flex flex-wrap gap-2"><SettingLink href="/admin/cart-settings">进入购物车设置</SettingLink><SettingLink href="/products">打开前台产品列表</SettingLink></div>
        </section>

        <section className="rounded-lg border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">支付方式</h2><SettingLink href="/admin/payments">支付概览</SettingLink></div>
          <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {health.paymentMethods.map((method) => <div key={method.key} className="rounded-md border p-3"><div className="flex items-start justify-between gap-2"><h3 className="font-semibold">{method.label}</h3><span className="text-xs text-muted-foreground">{method.status}</span></div><dl className="mt-3 space-y-1 text-sm"><div className="flex justify-between gap-2"><dt className="text-muted-foreground">配置</dt><dd>{method.configurationLabel}</dd></div><div className="flex justify-between gap-2"><dt className="text-muted-foreground">模式</dt><dd>{method.mode}</dd></div><div className="flex justify-between gap-2"><dt className="text-muted-foreground">币种</dt><dd>{method.currency}</dd></div></dl><Link href={paymentLinks[method.key]} className="mt-3 inline-flex text-sm font-medium text-primary hover:underline">进入设置</Link></div>)}
          </div>
        </section>

        <section className="rounded-lg border bg-card p-5">
          <h2 className="text-lg font-semibold">订单计算</h2>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><div><dt className="text-sm text-muted-foreground">基础 / 默认币种</dt><dd className="font-medium">USD / {currencies.defaultCurrency}</dd></div><div><dt className="text-sm text-muted-foreground">配送</dt><dd className="font-medium">{shipping.enabled ? `已启用 · 默认 ${shipping.defaultShippingAmount} ${shipping.currency}` : "已关闭"}</dd></div><div><dt className="text-sm text-muted-foreground">配送国家规则</dt><dd className="font-medium">{shipping.countryRates.length} 条</dd></div><div><dt className="text-sm text-muted-foreground">税费</dt><dd className="font-medium">{tax.enabled ? `已启用 · 默认 ${tax.defaultTaxRate}%` : "已关闭"} · {tax.countryRates.length} 条规则</dd></div></dl>
          <div className="mt-4 flex flex-wrap gap-2"><SettingLink href="/admin/settings/currency">货币与汇率</SettingLink><SettingLink href="/admin/shipping">配送设置</SettingLink><SettingLink href="/admin/tax">税费设置</SettingLink></div>
        </section>

        <section className="rounded-lg border bg-card p-5">
          <h2 className="text-lg font-semibold">营销工具</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3"><div><p className="text-sm text-muted-foreground">有效优惠码</p><p className="text-xl font-semibold">{marketing.activeCoupons}</p></div><div><p className="text-sm text-muted-foreground">邮件订阅</p><p className="font-semibold">{subscription.enabled ? "已启用" : "已关闭"}</p></div><div><p className="text-sm text-muted-foreground">已确认订阅者</p><p className="text-xl font-semibold">{marketing.confirmedSubscribers}</p></div></div>
          <div className="mt-4 flex flex-wrap gap-2"><SettingLink href="/admin/coupons">优惠码管理</SettingLink><SettingLink href="/admin/marketing/email-subscription">邮件订阅</SettingLink></div>
        </section>
      </div>
    </AdminShell>
  );
}
