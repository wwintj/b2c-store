import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { Button } from "@/components/ui/button";

export default function AdminCustomerTicketsPlaceholderPage() {
  return (
    <AdminShell
      title="客户工单"
      description="该模块用于注册用户登录账户后提交售后、订单或技术支持请求。"
      callbackUrl="/admin/customers/tickets"
    >
      <div className="rounded-xl border bg-card p-8 shadow-sm">
        <div className="max-w-2xl space-y-4">
          <p className="text-lg font-semibold">客户工单功能尚未启用</p>
          <p className="text-sm leading-6 text-muted-foreground">
            客户工单用于注册用户登录账户后提交售后、订单或技术支持请求。前台 Contact Us 表单提交的访客留言，请前往“访客留言 / 询盘管理”查看。
          </p>
          <Button asChild>
            <Link href="/admin/contact/messages">前往访客留言</Link>
          </Button>
        </div>
      </div>
    </AdminShell>
  );
}
