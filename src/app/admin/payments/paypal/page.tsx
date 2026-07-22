import { AdminShell } from "@/components/admin-shell";
import { PaymentSubnav, PaypalPaymentSettingsForm } from "@/components/admin/payment-settings-form";
import { getPaymentSettings, toPublicPaymentSettings } from "@/lib/settings/payment-settings";
import { getPaymentMethodHealth } from "@/lib/settings/store-health";
import { getCurrencySettings } from "@/lib/settings/currency-settings";

export default async function AdminPaypalPaymentsPage() {
  const [settings, currencies] = await Promise.all([getPaymentSettings().then(toPublicPaymentSettings), getCurrencySettings()]);

  return (
    <AdminShell title="PayPal 设置" description="配置 PayPal Orders v2 Client ID 和 Client Secret。" callbackUrl="/admin/payments/paypal">
      <PaymentSubnav />
      <PaypalPaymentSettingsForm settings={settings.paypal} health={getPaymentMethodHealth("paypal", settings, currencies)} />
    </AdminShell>
  );
}
