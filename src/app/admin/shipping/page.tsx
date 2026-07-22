import { AdminShell } from "@/components/admin-shell";
import { CheckoutSettingsSubnav } from "@/components/admin/checkout-settings-subnav";
import { ShippingSettingsForm } from "@/components/admin/shipping-settings-form";
import { getCountryOptions } from "@/lib/countries";
import { getShippingSettings } from "@/lib/settings/shipping-settings";

export default async function AdminShippingSettingsPage() {
  const [settings, countries] = await Promise.all([
    getShippingSettings(),
    Promise.resolve(getCountryOptions("zh"))
  ]);

  return (
    <AdminShell
      title="配送设置"
      description="配置默认运费、满额包邮与国家 / 地区运费规则。"
      callbackUrl="/admin/shipping"
    >
      <CheckoutSettingsSubnav />
      <ShippingSettingsForm settings={settings} countries={countries} />
    </AdminShell>
  );
}
