import Link from "next/link";
import { unstable_noStore as noStore } from "next/cache";
import { AdminShell } from "@/components/admin-shell";
import { CheckoutSettingsSubnav } from "@/components/admin/checkout-settings-subnav";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { getCurrencySettings } from "@/lib/settings/currency-settings";
import { getShippingSettings } from "@/lib/settings/shipping-settings";
import { getTaxSettings } from "@/lib/settings/tax-settings";

function WorkspaceLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted">
      {children}
    </Link>
  );
}

export default async function AdminCheckoutSettingsPage() {
  noStore();
  await requireSuperAdmin("/admin/checkout-settings");

  const [currencies, shipping, tax] = await Promise.all([
    getCurrencySettings(),
    getShippingSettings(),
    getTaxSettings()
  ]);

  return (
    <AdminShell
      title="结账与计费"
      description="集中查看货币、汇率、配送和税费配置，以及它们对订单结算的影响。"
      callbackUrl="/admin/checkout-settings"
    >
      <CheckoutSettingsSubnav />

      <div className="grid gap-4 xl:grid-cols-3">
        <section className="rounded-lg border bg-card p-5">
          <h2 className="text-lg font-semibold">货币与汇率</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex items-center justify-between gap-3"><dt className="text-muted-foreground">基础币种</dt><dd className="font-medium">{currencies.baseCurrency}</dd></div>
            <div className="flex items-center justify-between gap-3"><dt className="text-muted-foreground">默认显示币种</dt><dd className="font-medium">{currencies.defaultCurrency}</dd></div>
            <div className="flex items-center justify-between gap-3"><dt className="text-muted-foreground">启用币种</dt><dd className="font-medium">{currencies.enabledCurrencies.length} 种</dd></div>
          </dl>
          <div className="mt-5"><WorkspaceLink href="/admin/settings/currency">管理货币与汇率</WorkspaceLink></div>
        </section>

        <section className="rounded-lg border bg-card p-5">
          <h2 className="text-lg font-semibold">配送</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex items-center justify-between gap-3"><dt className="text-muted-foreground">启用状态</dt><dd className="font-medium">{shipping.enabled ? "已启用" : "已关闭"}</dd></div>
            <div className="flex items-center justify-between gap-3"><dt className="text-muted-foreground">默认运费</dt><dd className="font-medium">{shipping.defaultShippingAmount} {shipping.currency}</dd></div>
            <div className="flex items-center justify-between gap-3"><dt className="text-muted-foreground">配送币种</dt><dd className="font-medium">{shipping.currency}</dd></div>
            <div className="flex items-center justify-between gap-3"><dt className="text-muted-foreground">国家 / 地区规则</dt><dd className="font-medium">{shipping.countryRates.length} 条</dd></div>
            <div className="flex items-center justify-between gap-3"><dt className="text-muted-foreground">满额包邮</dt><dd className="font-medium">{shipping.freeShippingEnabled ? `已启用 · ${shipping.freeShippingThreshold} ${shipping.currency}` : "已关闭"}</dd></div>
          </dl>
          <div className="mt-5"><WorkspaceLink href="/admin/shipping">管理配送设置</WorkspaceLink></div>
        </section>

        <section className="rounded-lg border bg-card p-5">
          <h2 className="text-lg font-semibold">税费</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex items-center justify-between gap-3"><dt className="text-muted-foreground">启用状态</dt><dd className="font-medium">{tax.enabled ? "已启用" : "已关闭"}</dd></div>
            <div className="flex items-center justify-between gap-3"><dt className="text-muted-foreground">默认税率</dt><dd className="font-medium">{tax.defaultTaxRate}%</dd></div>
            <div className="flex items-center justify-between gap-3"><dt className="text-muted-foreground">商品价格</dt><dd className="font-medium">{tax.pricesIncludeTax ? "已含税" : "未含税"}</dd></div>
            <div className="flex items-center justify-between gap-3"><dt className="text-muted-foreground">配送费计税</dt><dd className="font-medium">{tax.taxShipping ? "是" : "否"}</dd></div>
            <div className="flex items-center justify-between gap-3"><dt className="text-muted-foreground">国家 / 地区规则</dt><dd className="font-medium">{tax.countryRates.length} 条</dd></div>
          </dl>
          <div className="mt-5"><WorkspaceLink href="/admin/tax">管理税费设置</WorkspaceLink></div>
        </section>
      </div>

      <section className="mt-5 rounded-lg border bg-card p-5">
        <h2 className="text-lg font-semibold">订单金额计算顺序</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          商品单价先换算为订单币种并汇总小计，再换算和计算配送费用；税费按适用商品及可选配送费计算，随后应用优惠码折扣，得到最终订单金额。
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2 text-sm font-medium">
          {["商品金额", "币种换算", "配送费用", "税费", "优惠码折扣", "最终订单金额"].map((step, index) => (
            <div key={step} className="flex items-center gap-2">
              {index ? <span className="text-muted-foreground" aria-hidden="true">→</span> : null}
              <span className="rounded-md border bg-muted/20 px-3 py-2">{step}</span>
            </div>
          ))}
        </div>
      </section>
    </AdminShell>
  );
}
