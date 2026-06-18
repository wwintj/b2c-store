import Link from "next/link";
import { unstable_noStore as noStore } from "next/cache";
import type { Prisma } from "@prisma/client";
import { AdminShell } from "@/components/admin-shell";
import { AdminToast } from "@/components/admin/admin-toast";
import { DeleteOrderButton } from "@/components/admin/delete-order-button";
import { Button } from "@/components/ui/button";
import {
  isOrderStatus,
  isPaymentStatus,
  orderStatusLabels,
  orderStatusOptions,
  paymentStatusLabels,
  paymentStatusOptions
} from "@/lib/admin/order-status";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { formatOrderAmount, formatOrderDate } from "@/lib/order-format";
import { prisma } from "@/lib/prisma";

function buildOrdersHref(params: {
  q?: string;
  status?: string;
  paymentStatus?: string;
  deleted?: string;
}) {
  const query = new URLSearchParams();

  if (params.q) query.set("q", params.q);
  if (params.status && params.status !== "all") query.set("status", params.status);
  if (params.paymentStatus && params.paymentStatus !== "all") {
    query.set("paymentStatus", params.paymentStatus);
  }
  if (params.deleted && params.deleted !== "active") {
    query.set("deleted", params.deleted);
  }

  const value = query.toString();
  return `/admin/orders${value ? `?${value}` : ""}`;
}

function paymentProviderLabel(provider: string | null) {
  if (provider === "stripe") return "Stripe";
  if (provider === "paypal") return "PayPal";
  if (provider === "alipay") return "支付寶";
  if (provider === "wechat_pay") return "微信支付";
  return "-";
}

function paymentReviewStatusLabel(status: string | null) {
  if (status === "submitted") return "待审核";
  if (status === "approved") return "已通过";
  if (status === "rejected") return "已拒绝";
  return "未提交";
}

function paymentReviewStatusClass(status: string | null) {
  if (status === "submitted") return "bg-amber-50 text-amber-700";
  if (status === "approved") return "bg-green-50 text-green-700";
  if (status === "rejected") return "bg-red-50 text-red-700";
  return "bg-muted text-muted-foreground";
}

function orderStatusClass(status: string) {
  if (status === "pending") return "bg-amber-50 text-amber-700";
  if (status === "confirmed") return "bg-blue-50 text-blue-700";
  if (status === "shipped") return "bg-purple-50 text-purple-700";
  if (status === "completed") return "bg-green-50 text-green-700";
  if (status === "cancelled") return "bg-red-50 text-red-700";
  return "bg-muted text-muted-foreground";
}

function paymentStatusClass(status: string) {
  if (status === "paid") return "bg-green-50 text-green-700";
  if (status === "unpaid") return "bg-amber-50 text-amber-700";
  if (status === "refunded") return "bg-purple-50 text-purple-700";
  return "bg-muted text-muted-foreground";
}

export default async function AdminOrdersPage({
  searchParams
}: {
  searchParams: Promise<{
    q?: string;
    status?: string;
    paymentStatus?: string;
    deleted?: string;
    error?: string;
    deletedSuccess?: string;
  }>;
}) {
  noStore();
  await requireSuperAdmin("/admin/orders");

  const {
    q = "",
    status = "all",
    paymentStatus = "all",
    deleted = "active",
    error,
    deletedSuccess
  } = await searchParams;
  const keyword = q.trim();
  const where: Prisma.OrderWhereInput = {};

  if (keyword) {
    where.OR = [
      { orderNumber: { contains: keyword } },
      { email: { contains: keyword } },
      { name: { contains: keyword } }
    ];
  }

  if (status !== "all" && isOrderStatus(status)) {
    where.status = status;
  }

  if (paymentStatus !== "all" && isPaymentStatus(paymentStatus)) {
    where.paymentStatus = paymentStatus;
  }

  if (deleted === "deleted") {
    where.deletedAt = { not: null };
  } else if (deleted !== "all") {
    where.deletedAt = null;
  }

  const orders = await prisma.order.findMany({
    where,
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      orderNumber: true,
      name: true,
      email: true,
      status: true,
      paymentStatus: true,
      paymentProvider: true,
      paymentReviewStatus: true,
      couponCode: true,
      discountAmount: true,
      totalAmount: true,
      currency: true,
      createdAt: true,
      deletedAt: true
    },
    take: 200
  });

  return (
    <AdminShell
      title="訂單管理"
      description="查看前台訂單、篩選狀態並進入詳情修改訂單與支付狀態。"
      callbackUrl="/admin/orders"
    >
      <AdminToast
        type={error ? "error" : "success"}
        message={error ? `操作失敗：${error}` : deletedSuccess ? "訂單已刪除。" : ""}
      />
      <div className="space-y-5">
        {error ? (
          <p className="rounded-md border bg-muted p-3 text-sm text-muted-foreground">
            操作失敗：{error}
          </p>
        ) : null}

        <form
          action="/admin/orders"
          className="grid gap-3 rounded-md border bg-card p-4 lg:grid-cols-[minmax(220px,1fr)_180px_180px_180px_auto] lg:items-end"
        >
          <label className="space-y-2 text-sm">
            <span className="font-medium">搜尋</span>
            <input
              name="q"
              defaultValue={keyword}
              placeholder="訂單號、客戶姓名或 Email"
              className="h-10 w-full rounded-md border bg-background px-3"
            />
          </label>

          <label className="space-y-2 text-sm">
            <span className="font-medium">訂單狀態</span>
            <select
              name="status"
              defaultValue={status}
              className="h-10 w-full rounded-md border bg-background px-3"
            >
              <option value="all">全部</option>
              {orderStatusOptions.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-2 text-sm">
            <span className="font-medium">支付狀態</span>
            <select
              name="paymentStatus"
              defaultValue={paymentStatus}
              className="h-10 w-full rounded-md border bg-background px-3"
            >
              <option value="all">全部</option>
              {paymentStatusOptions.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-2 text-sm">
            <span className="font-medium">刪除狀態</span>
            <select
              name="deleted"
              defaultValue={deleted}
              className="h-10 w-full rounded-md border bg-background px-3"
            >
              <option value="active">正常訂單</option>
              <option value="deleted">已刪除訂單</option>
              <option value="all">全部訂單</option>
            </select>
          </label>

          <div className="flex gap-2">
            <Button type="submit">篩選</Button>
            <Button asChild variant="outline">
              <Link href="/admin/orders">清除</Link>
            </Button>
          </div>
        </form>

        <div className="flex flex-wrap gap-2 text-sm">
          {[
            { value: "all", label: "全部" },
            ...orderStatusOptions,
            { value: "deleted", label: "已删除" }
          ].map((item) => {
            const isDeletedFilter = item.value === "deleted";
            const isActive =
              isDeletedFilter
                ? deleted === "deleted"
                : deleted !== "deleted" && status === item.value;

            return (
              <Button
                key={item.value}
                asChild
                size="sm"
                variant={isActive ? "default" : "outline"}
              >
                <Link
                  href={buildOrdersHref({
                    q: keyword,
                    status: isDeletedFilter ? "all" : item.value,
                    paymentStatus,
                    deleted: isDeletedFilter ? "deleted" : "active"
                  })}
                >
                  {item.label}
                </Link>
              </Button>
            );
          })}
        </div>

        <div className="overflow-x-auto rounded-md border">
          <table className="min-w-[1160px] w-full text-left text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="px-3 py-2 font-medium">訂單號</th>
                <th className="px-3 py-2 font-medium">客戶姓名</th>
                <th className="px-3 py-2 font-medium">客戶 Email</th>
                <th className="px-3 py-2 font-medium">下單時間</th>
                <th className="px-3 py-2 font-medium">刪除狀態</th>
                <th className="px-3 py-2 font-medium">訂單狀態</th>
                <th className="px-3 py-2 font-medium">支付狀態</th>
                <th className="px-3 py-2 font-medium">支付方式</th>
                <th className="px-3 py-2 font-medium">付款審核</th>
                <th className="px-3 py-2 font-medium">優惠碼</th>
                <th className="px-3 py-2 font-medium">總金額</th>
                <th className="px-3 py-2 font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {orders.length ? (
                orders.map((order) => (
                  <tr key={order.id} className="border-t">
                    <td className="px-3 py-3 font-medium">{order.orderNumber}</td>
                    <td className="px-3 py-3">{order.name}</td>
                    <td className="px-3 py-3">{order.email}</td>
                    <td className="px-3 py-3">{formatOrderDate(order.createdAt, "zh")}</td>
                    <td className="px-3 py-3">
                      {order.deletedAt ? (
                        <span className="rounded-full bg-red-50 px-2 py-1 text-xs text-red-700">
                          已删除
                        </span>
                      ) : (
                        <span className="rounded-full bg-green-50 px-2 py-1 text-xs text-green-700">
                          正常
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <span className={`rounded-full px-2 py-1 text-xs ${orderStatusClass(order.status)}`}>
                        {orderStatusLabels[order.status as keyof typeof orderStatusLabels] ?? order.status}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <span className={`rounded-full px-2 py-1 text-xs ${paymentStatusClass(order.paymentStatus)}`}>
                        {paymentStatusLabels[order.paymentStatus as keyof typeof paymentStatusLabels] ?? order.paymentStatus}
                      </span>
                    </td>
                    <td className="px-3 py-3">{paymentProviderLabel(order.paymentProvider)}</td>
                    <td className="px-3 py-3">
                      <span className={`rounded-full px-2 py-1 text-xs ${paymentReviewStatusClass(order.paymentReviewStatus)}`}>
                        {paymentReviewStatusLabel(order.paymentReviewStatus)}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      {order.couponCode && Number(order.discountAmount) > 0 ? (
                        <span className="text-green-700">
                          {order.couponCode} / -{formatOrderAmount(order.discountAmount, order.currency, "zh")}
                        </span>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td className="px-3 py-3">
                      {formatOrderAmount(order.totalAmount, order.currency, "zh")}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-2">
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/admin/orders/${order.id}`}>查看詳情</Link>
                        </Button>
                        {!order.deletedAt ? (
                          <DeleteOrderButton id={order.id} />
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={12} className="px-3 py-8 text-center text-muted-foreground">
                    暫無符合條件的訂單
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AdminShell>
  );
}
