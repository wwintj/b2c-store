import { AdminShell } from "@/components/admin-shell";
import { AlipayPaymentSettingsForm, PaymentSubnav } from "@/components/admin/payment-settings-form";
import { getPaymentSettings, toPublicPaymentSettings } from "@/lib/settings/payment-settings";

export default async function AdminAlipayPaymentsPage() {
  const settings = toPublicPaymentSettings(await getPaymentSettings());

  return (
    <AdminShell title="支付寶設置" description="配置支付寶 manual_qr 收款和後續 API 接入所需字段。" callbackUrl="/admin/payments/alipay">
      <PaymentSubnav />
      <AlipayPaymentSettingsForm settings={settings.alipay} />
    </AdminShell>
  );
}
