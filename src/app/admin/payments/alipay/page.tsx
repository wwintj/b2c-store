import { AdminShell } from "@/components/admin-shell";
import { AlipayPaymentSettingsForm, PaymentSubnav } from "@/components/admin/payment-settings-form";
import { getPaymentSettings, toPublicPaymentSettings } from "@/lib/settings/payment-settings";
import { getPaymentMethodHealth } from "@/lib/settings/store-health";
import { getCurrencySettings } from "@/lib/settings/currency-settings";

export default async function AdminAlipayPaymentsPage() {
  const [settings, currencies] = await Promise.all([getPaymentSettings().then(toPublicPaymentSettings), getCurrencySettings()]);

  return (
    <AdminShell title="支付宝设置" description="配置支付宝手动二维码收款，并保留后续 API 接入字段。" callbackUrl="/admin/payments/alipay">
      <PaymentSubnav />
      <AlipayPaymentSettingsForm settings={settings.alipay} health={getPaymentMethodHealth("alipay", settings, currencies)} />
    </AdminShell>
  );
}
