import { AdminShell } from "@/components/admin-shell";
import { PaymentSubnav, WechatPayPaymentSettingsForm } from "@/components/admin/payment-settings-form";
import { getPaymentSettings, toPublicPaymentSettings } from "@/lib/settings/payment-settings";

export default async function AdminWechatPayPaymentsPage() {
  const settings = toPublicPaymentSettings(await getPaymentSettings());

  return (
    <AdminShell title="微信支付設置" description="配置微信支付 manual_qr 收款和後續 API 接入所需字段。" callbackUrl="/admin/payments/wechat-pay">
      <PaymentSubnav />
      <WechatPayPaymentSettingsForm settings={settings.wechatPay} />
    </AdminShell>
  );
}
