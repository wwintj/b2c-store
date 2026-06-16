import { AdminShell } from "@/components/admin-shell";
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
      title="稅費設置"
      description="配置默認稅率、價格含稅、運費計稅與國家 / 地區稅率規則。"
      callbackUrl="/admin/tax"
    >
      <TaxSettingsForm settings={settings} countries={countries} />
    </AdminShell>
  );
}
