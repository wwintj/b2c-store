import { AdminShell } from "@/components/admin-shell";
import { CartSettingsForm } from "@/components/admin/cart-settings-form";
import { getCartSettings } from "@/lib/settings/cart-settings";

export default async function AdminCartSettingsPage() {
  const cartSettings = await getCartSettings();

  return (
    <AdminShell
      title="购物车设置"
      description="控制前台销售模式、价格显示、会员入口、购物车和购买按钮。"
    >
      <CartSettingsForm enabled={cartSettings.enabled} />
    </AdminShell>
  );
}
