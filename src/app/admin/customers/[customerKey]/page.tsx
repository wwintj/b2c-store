import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { CustomerAdminNotesPanel } from "@/components/admin/customer-admin-notes-panel";
import { Button } from "@/components/ui/button";
import {
  customerSourceMeta,
  getCustomerDetail,
  type CustomerSource
} from "@/lib/admin/customers";
import {
  contactPriorityLabels,
  contactStatusLabels,
  normalizeContactPriority,
  normalizeContactStatus
} from "@/lib/contact";

function formatDateTime(value: Date | null | undefined) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("zh-TW", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(value);
}

function formatMoney(amount: number, currency: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency || "USD"
  }).format(amount);
}

function SourceBadges({ sources }: { sources: CustomerSource[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {sources.map((source) => (
        <span key={source} className={`rounded-full border px-2 py-1 text-xs font-medium ${customerSourceMeta[source].badgeClassName}`}>
          {customerSourceMeta[source].label}
        </span>
      ))}
    </div>
  );
}

function orderStatusLabel(value: string) {
  const labels: Record<string, string> = {
    pending: "待处理",
    confirmed: "已确认",
    shipped: "已发货",
    completed: "已完成",
    cancelled: "已取消"
  };
  return labels[value] || value;
}

function paymentStatusLabel(value: string) {
  const labels: Record<string, string> = {
    unpaid: "未支付",
    paid: "已支付",
    refunded: "已退款"
  };
  return labels[value] || value;
}

export default async function AdminCustomerDetailPage({
  params
}: {
  params: Promise<{ customerKey: string }>;
}) {
  const { customerKey } = await params;
  const data = await getCustomerDetail(customerKey);

  return (
    <AdminShell
      title="客户详情"
      description="按邮箱汇总注册、订单与询盘记录。当前版本为只读概览，不会修改客户数据。"
      callbackUrl="/admin/customers"
    >
      {data.hasError ? (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          客户详情读取失败，请稍后再试。
        </div>
      ) : !data.customer ? (
        <div className="rounded-md border bg-card p-6 text-sm text-muted-foreground">
          <p className="text-base font-semibold text-foreground">未找到客户</p>
          <p className="mt-2">没有找到邮箱为 {data.email || "-"} 的注册用户、订单或询盘记录。</p>
          <Button asChild className="mt-4" variant="outline">
            <Link href="/admin/customers">返回客户概览</Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="rounded-lg border bg-card p-5">
            <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
              <div>
                <h2 className="text-xl font-semibold">{data.customer.name}</h2>
                <p className="mt-1 break-all text-sm text-muted-foreground">{data.customer.email}</p>
                <div className="mt-3"><SourceBadges sources={data.customer.sources} /></div>
              </div>
              <Button asChild variant="outline">
                <Link href="/admin/customers">返回客户概览</Link>
              </Button>
            </div>
            <div className="mt-5 grid gap-3 text-sm md:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-md border bg-background p-3">
                <p className="text-xs text-muted-foreground">电话</p>
                <p className="mt-1">{data.customer.phone || "-"}</p>
              </div>
              <div className="rounded-md border bg-background p-3">
                <p className="text-xs text-muted-foreground">公司</p>
                <p className="mt-1">{data.customer.companyName || "-"}</p>
              </div>
              <div className="rounded-md border bg-background p-3">
                <p className="text-xs text-muted-foreground">最近活动</p>
                <p className="mt-1">{formatDateTime(data.customer.lastActivityAt)}</p>
              </div>
              <div className="rounded-md border bg-background p-3">
                <p className="text-xs text-muted-foreground">注册时间</p>
                <p className="mt-1">{formatDateTime(data.customer.registeredAt)}</p>
              </div>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-5">
            {[
              ["订单数", data.customer.orderCount],
              ["累计消费", formatMoney(data.customer.totalSpent, data.customer.currency)],
              ["询盘数", data.customer.inquiryCount],
              ["最近订单", formatDateTime(data.customer.latestOrderAt)],
              ["最近询盘", formatDateTime(data.customer.latestInquiryAt)]
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg border bg-card p-4 shadow-sm">
                <p className="text-sm text-muted-foreground">{label}</p>
                <p className="mt-2 text-xl font-semibold">{value}</p>
              </div>
            ))}
          </div>

          <CustomerAdminNotesPanel customerEmail={data.customer.email} notes={data.adminNotes} />

          <section className="rounded-md border bg-card p-4">
            <h2 className="text-base font-semibold">订单记录</h2>
            {data.orders.length ? (
              <div className="mt-4 overflow-x-auto rounded-md border">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="px-3 py-2 font-medium">订单号</th>
                      <th className="px-3 py-2 font-medium">时间</th>
                      <th className="px-3 py-2 font-medium">金额</th>
                      <th className="px-3 py-2 font-medium">状态</th>
                      <th className="px-3 py-2 font-medium">操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.orders.map((order) => (
                      <tr key={order.id} className="border-t">
                        <td className="px-3 py-3 font-medium">{order.orderNumber}</td>
                        <td className="px-3 py-3 text-muted-foreground">{formatDateTime(order.createdAt)}</td>
                        <td className="px-3 py-3">{formatMoney(Number(order.totalAmount.toString()), order.currency)}</td>
                        <td className="px-3 py-3">{orderStatusLabel(order.status)} / {paymentStatusLabel(order.paymentStatus)}</td>
                        <td className="px-3 py-3">
                          <Button asChild size="sm" variant="outline">
                            <Link href={`/admin/orders/${order.id}`}>查看订单</Link>
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">暂无订单记录</p>
            )}
          </section>

          <section className="rounded-md border bg-card p-4">
            <h2 className="text-base font-semibold">询盘记录</h2>
            {data.inquiries.length ? (
              <div className="mt-4 overflow-x-auto rounded-md border">
                <table className="w-full min-w-[820px] text-left text-sm">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="px-3 py-2 font-medium">时间</th>
                      <th className="px-3 py-2 font-medium">状态</th>
                      <th className="px-3 py-2 font-medium">优先级</th>
                      <th className="px-3 py-2 font-medium">主题 / 摘要</th>
                      <th className="px-3 py-2 font-medium">操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.inquiries.map((inquiry) => (
                      <tr key={inquiry.id} className="border-t align-top">
                        <td className="whitespace-nowrap px-3 py-3 text-muted-foreground">{formatDateTime(inquiry.createdAt)}</td>
                        <td className="px-3 py-3">{contactStatusLabels[normalizeContactStatus(inquiry.status)]}</td>
                        <td className="px-3 py-3">{contactPriorityLabels[normalizeContactPriority(inquiry.priority)]}</td>
                        <td className="max-w-lg px-3 py-3">
                          <p className="font-medium">{inquiry.subject || "-"}</p>
                          <p className="mt-1 line-clamp-2 text-muted-foreground">{inquiry.message}</p>
                        </td>
                        <td className="px-3 py-3">
                          <Button asChild size="sm" variant="outline">
                            <Link href={`/admin/contact/messages/${inquiry.id}`}>查看询盘</Link>
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">暂无询盘记录</p>
            )}
          </section>

          <section className="rounded-md border bg-card p-4">
            <h2 className="text-base font-semibold">最近活动</h2>
            {data.activities.length ? (
              <div className="mt-4 space-y-3">
                {data.activities.map((activity, index) => (
                  <div key={`${activity.type}-${activity.at.toISOString()}-${index}`} className="flex flex-col gap-2 rounded-md border bg-background p-3 text-sm md:flex-row md:items-center md:justify-between">
                    <div>
                      <p className="font-medium">{activity.label}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{formatDateTime(activity.at)}</p>
                    </div>
                    {activity.href ? (
                      <Button asChild size="sm" variant="outline">
                        <Link href={activity.href}>查看</Link>
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">暂无活动记录</p>
            )}
          </section>
        </div>
      )}
    </AdminShell>
  );
}
