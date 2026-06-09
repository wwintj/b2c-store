import { AdminShell } from "@/components/admin-shell";
import { ChangePasswordForm } from "@/components/admin/change-password-form";

export default function AdminChangePasswordPage() {
  return (
    <AdminShell
      title="修改密碼"
      description="修改目前管理員帳號密碼。成功後需要重新登入。"
    >
      <ChangePasswordForm />
    </AdminShell>
  );
}
