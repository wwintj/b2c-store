import { AdminShell } from "@/components/admin-shell";
import { PaymentSubnav, StripePaymentSettingsForm } from "@/components/admin/payment-settings-form";
import { getPaymentSettings, toPublicPaymentSettings } from "@/lib/settings/payment-settings";

export default async function AdminStripePaymentsPage() {
  const settings = toPublicPaymentSettings(await getPaymentSettings());

  return (
    <AdminShell title="Stripe 設置" description="配置 Stripe Checkout、密鑰和 webhook secret。" callbackUrl="/admin/payments/stripe">
      <PaymentSubnav />
      <StripePaymentSettingsForm settings={settings.stripe} />
    </AdminShell>
  );
}
