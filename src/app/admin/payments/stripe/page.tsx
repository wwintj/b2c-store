import { AdminShell } from "@/components/admin-shell";
import { PaymentSubnav, StripePaymentSettingsForm } from "@/components/admin/payment-settings-form";
import { getPaymentSettings, toPublicPaymentSettings } from "@/lib/settings/payment-settings";
import { getPaymentMethodHealth } from "@/lib/settings/store-health";
import { getCurrencySettings } from "@/lib/settings/currency-settings";

export default async function AdminStripePaymentsPage() {
  const [settings, currencies] = await Promise.all([getPaymentSettings().then(toPublicPaymentSettings), getCurrencySettings()]);

  return (
    <AdminShell title="Stripe 设置" description="配置 Stripe Checkout、密钥和 Webhook Secret。" callbackUrl="/admin/payments/stripe">
      <PaymentSubnav />
      <StripePaymentSettingsForm settings={settings.stripe} health={getPaymentMethodHealth("stripe", settings, currencies)} />
    </AdminShell>
  );
}
