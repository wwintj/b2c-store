import { AdminShell } from "@/components/admin-shell";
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
      title="配送設置"
      description="配置默認運費、滿額包郵與國家 / 地區運費規則。"
      callbackUrl="/admin/shipping"
    >
      <ShippingSettingsForm settings={settings} countries={countries} />
    </AdminShell>
  );
}
