import { AdminShell } from "@/components/admin-shell";
import { CheckoutSettingsSubnav } from "@/components/admin/checkout-settings-subnav";
import { CurrencySettingsForm } from "@/components/admin/currency-settings-form";
import { getCurrencySettings } from "@/lib/settings/currency-settings";

export default async function AdminCurrencySettingsPage() {
  const settings = await getCurrencySettings();

  return (
    <AdminShell
      title="货币与汇率"
      description="配置前台可用币种、默认显示币种与手动 USD 汇率。"
      callbackUrl="/admin/settings/currency"
    >
      <CheckoutSettingsSubnav />
      <CurrencySettingsForm settings={settings} />
    </AdminShell>
  );
}
