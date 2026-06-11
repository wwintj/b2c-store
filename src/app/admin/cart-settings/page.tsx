import { AdminShell } from "@/components/admin-shell";
import { CartSettingsForm } from "@/components/admin/cart-settings-form";
import { getCartSettings } from "@/lib/settings/cart-settings";

export default async function AdminCartSettingsPage() {
  const cartSettings = await getCartSettings();

  return (
    <AdminShell
      title="購物車設定"
      description="控制前台是否顯示購物車、會員入口、價格與購買相關按鈕。"
    >
      <CartSettingsForm enabled={cartSettings.enabled} />
    </AdminShell>
  );
}
