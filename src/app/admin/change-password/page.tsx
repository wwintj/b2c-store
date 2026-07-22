import { AdminShell } from "@/components/admin-shell";
import { ChangePasswordForm } from "@/components/admin/change-password-form";
import { SystemSecuritySubnav } from "@/components/admin/system-security-subnav";
import { requireSuperAdmin } from "@/lib/auth/guards";

export default async function AdminChangePasswordPage() {
  await requireSuperAdmin("/admin/change-password");
  return (
    <AdminShell
      title="我的密码"
      description="修改当前管理员账户密码。成功后当前浏览器退出登录，其他设备旧会话也会失效。"
      callbackUrl="/admin/change-password"
    >
      <div className="space-y-6">
        <SystemSecuritySubnav />
        <ChangePasswordForm />
      </div>
    </AdminShell>
  );
}
