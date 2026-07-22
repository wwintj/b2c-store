import Link from "next/link";
import { unstable_noStore as noStore } from "next/cache";
import { AdminShell } from "@/components/admin-shell";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { getCartSettings } from "@/lib/settings/cart-settings";
import { getCurrencySettings } from "@/lib/settings/currency-settings";
import { getPaymentSettings, toPublicPaymentSettings } from "@/lib/settings/payment-settings";
import { getShippingSettings } from "@/lib/settings/shipping-settings";
import { getStoreHealth } from "@/lib/settings/store-health";
import { getTaxSettings } from "@/lib/settings/tax-settings";

async function getPromotionSummary() {
  const now = new Date();
  try {
    const activeCoupons = await prisma.coupon.count({
      where: {
        isActive: true,
        AND: [
          { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
          { OR: [{ endsAt: null }, { endsAt: { gte: now } }] }
        ]
      }
    });
    return { activeCoupons };
  } catch {
    return { activeCoupons: 0 };
  }
}

function SettingLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="inline-flex rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted">{children}</Link>;
}

export default async function AdminStoreSettingsPage() {
  noStore();
  await requireSuperAdmin("/admin/store-settings");
  const [cart, payments, currencies, shipping, tax, promotion] = await Promise.all([
    getCartSettings(),
    getPaymentSettings().then(toPublicPaymentSettings),
    getCurrencySettings(),
    getShippingSettings(),
    getTaxSettings(),
    getPromotionSummary()
  ]);
  const health = getStoreHealth({ cart, payments, currencies, shipping, tax });
  const salesStatus = cart.enabled ? "已启用" : "已关闭";

  return (
    <AdminShell title="商店概览" description="查看销售模式、支付方式、货币、配送、税费和促销功能的当前状态。" callbackUrl="/admin/store-settings">
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <section className="rounded-lg border bg-card p-3"><p className="text-xs text-muted-foreground">销售模式</p><p className="mt-1 text-lg font-semibold">{cart.enabled ? "商城销售已启用" : "展示 / 询盘模式"}</p><p className="mt-1 text-xs text-muted-foreground">统一控制价格、会员、购物车和购买按钮</p></section>
          <section className="rounded-lg border bg-card p-3"><p className="text-xs text-muted-foreground">支付状态</p><p className="mt-1 text-xl font-semibold">可用 {health.availablePaymentCount} / 4</p><p className="mt-1 text-xs text-muted-foreground">需要处理 {health.needsAttentionCount} 个</p></section>
          <section className="rounded-lg border bg-card p-3"><p className="text-xs text-muted-foreground">默认显示币种</p><p className="mt-1 text-xl font-semibold">{currencies.defaultCurrency}</p><p className="mt-1 text-xs text-muted-foreground">已启用 {currencies.enabledCurrencies.length} 种币种</p></section>
          <section className="rounded-lg border bg-card p-3"><p className="text-xs text-muted-foreground">结账状态</p><p className="mt-1 text-sm font-semibold">配送：{shipping.enabled ? "已启用" : "已关闭"} · 税费：{tax.enabled ? "已启用" : "已关闭"}</p><p className="mt-1 text-xs text-muted-foreground">配送规则 {shipping.countryRates.length} 条 · 税率规则 {tax.countryRates.length} 条</p></section>
        </div>

        <section className="rounded-lg border bg-card p-5">
          <h2 className="text-lg font-semibold">配置健康检查</h2>
          {health.issues.length ? <ul className="mt-3 space-y-2 text-sm text-amber-800">{health.issues.map((issue) => <li key={issue}>• {issue}</li>)}</ul> : <p className="mt-2 text-sm text-emerald-700">当前未发现商店结账配置问题。</p>}
        </section>

        <section className="rounded-lg border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="text-lg font-semibold">销售设置</h2><p className="mt-1 text-sm text-muted-foreground">这些前台销售功能当前由同一个销售总开关控制。</p></div>
            <SettingLink href="/admin/cart-settings">进入销售设置</SettingLink>
          </div>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              ["销售模式", cart.enabled ? "商城销售" : "展示 / 询盘"],
              ["价格显示", salesStatus],
              ["会员入口", salesStatus],
              ["购物车", salesStatus],
              ["购买按钮", salesStatus]
            ].map(([label, value]) => <div key={label} className="rounded-md border bg-muted/20 p-3"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 font-medium">{value}</dd></div>)}
          </dl>
          <p className="mt-3 text-sm text-muted-foreground">关闭销售不会删除商品价格或订单数据，前台仍可用于产品展示和询盘。</p>
        </section>

        <section className="rounded-lg border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">支付设置</h2><SettingLink href="/admin/payments">进入支付设置</SettingLink></div>
          <dl className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
            {[
              ["可用支付方式", health.availablePaymentCount],
              ["已启用支付方式", health.enabledPaymentCount],
              ["配置完整", health.configuredPaymentCount],
              ["需要处理", health.needsAttentionCount]
            ].map(([label, value]) => <div key={label} className="rounded-md border bg-muted/20 p-3"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 text-xl font-semibold">{value} / 4</dd></div>)}
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            {health.paymentMethods.map((method) => <span key={method.key} className="rounded-full border bg-muted/20 px-3 py-1 text-xs"><span className="font-medium">{method.label}</span> · {method.status}</span>)}
          </div>
        </section>

        <section className="rounded-lg border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">结账与计费</h2><SettingLink href="/admin/checkout-settings">进入结账与计费</SettingLink></div>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div><dt className="text-sm text-muted-foreground">默认显示币种</dt><dd className="font-medium">{currencies.defaultCurrency} · 已启用 {currencies.enabledCurrencies.length} 种</dd></div>
            <div><dt className="text-sm text-muted-foreground">配送状态</dt><dd className="font-medium">{shipping.enabled ? "已启用" : "已关闭"} · {shipping.countryRates.length} 条规则</dd></div>
            <div><dt className="text-sm text-muted-foreground">税费状态</dt><dd className="font-medium">{tax.enabled ? "已启用" : "已关闭"} · {tax.countryRates.length} 条规则</dd></div>
            <div><dt className="text-sm text-muted-foreground">计费顺序</dt><dd className="font-medium">币种 · 配送 · 税费 · 优惠</dd></div>
          </dl>
        </section>

        <section className="rounded-lg border bg-card p-5">
          <h2 className="text-lg font-semibold">促销工具</h2>
          <div className="mt-4"><p className="text-sm text-muted-foreground">有效优惠码</p><p className="text-xl font-semibold">{promotion.activeCoupons}</p></div>
          <div className="mt-4"><SettingLink href="/admin/coupons">优惠码管理</SettingLink></div>
        </section>
      </div>
    </AdminShell>
  );
}
