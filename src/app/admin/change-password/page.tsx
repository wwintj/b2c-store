import { AdminShell } from "@/components/admin-shell";
import { ChangePasswordForm } from "@/components/admin/change-password-form";

export default function AdminChangePasswordPage() {
  return (
    <AdminShell
      title="修改密码"
      description="修改当前管理员账号密码。成功后需要重新登录。"
    >
      <ChangePasswordForm />
    </AdminShell>
  );
}
