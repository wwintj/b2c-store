import { AdminShell } from "@/components/admin-shell";
import { PaymentSubnav, WechatPayPaymentSettingsForm } from "@/components/admin/payment-settings-form";
import { getPaymentSettings, toPublicPaymentSettings } from "@/lib/settings/payment-settings";
import { getPaymentMethodHealth } from "@/lib/settings/store-health";
import { getCurrencySettings } from "@/lib/settings/currency-settings";

export default async function AdminWechatPayPaymentsPage() {
  const [settings, currencies] = await Promise.all([getPaymentSettings().then(toPublicPaymentSettings), getCurrencySettings()]);

  return (
    <AdminShell title="微信支付设置" description="配置微信支付手动二维码收款，并保留后续 API 接入字段。" callbackUrl="/admin/payments/wechat-pay">
      <PaymentSubnav />
      <WechatPayPaymentSettingsForm settings={settings.wechatPay} health={getPaymentMethodHealth("wechatPay", settings, currencies)} />
    </AdminShell>
  );
}
