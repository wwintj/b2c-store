import { AdminShell } from "@/components/admin-shell";
import { NotFoundRedirect } from "@/components/not-found-redirect";

export default function AdminNotFound() {
  return (
    <AdminShell
      title="后台页面不存在"
      description="该后台页面可能已被移动或删除。"
      callbackUrl="/admin"
    >
      <NotFoundRedirect
        title="后台页面不存在"
        description="该后台页面可能已被移动或删除。"
        redirecting="{seconds} 秒后返回后台首页。"
        backLabel="返回上一页"
        homeLabel="返回后台首页"
        homeHref="/admin"
        preferAdminReferrer
      />
    </AdminShell>
  );
}
