import { AdminShell } from "@/components/admin-shell";
import { CheckoutSettingsSubnav } from "@/components/admin/checkout-settings-subnav";
import { TaxSettingsForm } from "@/components/admin/tax-settings-form";
import { getCountryOptions } from "@/lib/countries";
import { getTaxSettings } from "@/lib/settings/tax-settings";

export default async function AdminTaxSettingsPage() {
  const [settings, countries] = await Promise.all([
    getTaxSettings(),
    Promise.resolve(getCountryOptions("zh"))
  ]);

  return (
    <AdminShell
      title="税费设置"
      description="配置默认税率、价格含税、运费计税与国家 / 地区税率规则。"
      callbackUrl="/admin/tax"
    >
      <CheckoutSettingsSubnav />
      <TaxSettingsForm settings={settings} countries={countries} />
    </AdminShell>
  );
}
