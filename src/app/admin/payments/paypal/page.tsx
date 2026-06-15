import { AdminShell } from "@/components/admin-shell";
import { PaymentSubnav, PaypalPaymentSettingsForm } from "@/components/admin/payment-settings-form";
import { getPaymentSettings, toPublicPaymentSettings } from "@/lib/settings/payment-settings";

export default async function AdminPaypalPaymentsPage() {
  const settings = toPublicPaymentSettings(await getPaymentSettings());

  return (
    <AdminShell title="PayPal 設置" description="配置 PayPal Orders v2 client id 和 secret。" callbackUrl="/admin/payments/paypal">
      <PaymentSubnav />
      <PaypalPaymentSettingsForm settings={settings.paypal} />
    </AdminShell>
  );
}
