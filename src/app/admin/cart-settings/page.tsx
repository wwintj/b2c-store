import { AdminShell } from "@/components/admin-shell";
import { CartSettingsForm } from "@/components/admin/cart-settings-form";
import { getCartSettings } from "@/lib/settings/cart-settings";

export default async function AdminCartSettingsPage() {
  const cartSettings = await getCartSettings();

  return (
    <AdminShell
      title="销售设置"
      description="控制商城销售模式、价格显示、会员入口、购物车和购买按钮。"
      callbackUrl="/admin/cart-settings"
    >
      <CartSettingsForm enabled={cartSettings.enabled} />
    </AdminShell>
  );
}
