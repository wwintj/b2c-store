import Link from "next/link";
import { notFound } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";
import { AdminShell } from "@/components/admin-shell";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { updateAdminOrderStatus } from "@/lib/admin/order-actions";
import {
  orderStatusLabels,
  orderStatusOptions,
  paymentStatusLabels,
  paymentStatusOptions
} from "@/lib/admin/order-status";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { formatOrderAmount, formatOrderDate } from "@/lib/order-format";
import { prisma } from "@/lib/prisma";

export default async function AdminOrderDetailPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  noStore();

  const [{ id }, { saved, error }] = await Promise.all([
    params,
    searchParams,
    requireSuperAdmin("/admin/orders")
  ]);
  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      items: {
        orderBy: { createdAt: "asc" }
      },
      user: {
        select: {
          id: true,
          email: true,
          name: true
        }
      }
    }
  });

  if (!order) {
    notFound();
  }

  const errorMessages: Record<string, string> = {
    invalid_status: "請選擇有效的訂單狀態與支付狀態。",
    not_found: "訂單不存在。"
  };

  return (
    <AdminShell
      title="訂單詳情"
      description="查看訂單內容、客戶與收貨資訊，並手動更新訂單與支付狀態。"
      callbackUrl={`/admin/orders/${id}`}
    >
      <AdminToast
        type={error ? "error" : "success"}
        message={error ? errorMessages[error] ?? "操作失敗，請稍後再試。" : saved ? "訂單狀態已保存。" : ""}
      />

      <div className="space-y-5">
        <Button asChild variant="outline">
          <Link href="/admin/orders">返回訂單列表</Link>
        </Button>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-5">
            <Card>
              <CardHeader>
                <CardTitle>訂單基礎資訊</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 text-sm md:grid-cols-2">
                <p>
                  <span className="font-medium">訂單號：</span>
                  <span className="text-muted-foreground">{order.orderNumber}</span>
                </p>
                <p>
                  <span className="font-medium">總金額：</span>
                  <span className="text-muted-foreground">
                    {formatOrderAmount(order.totalAmount, order.currency, "zh")}
                  </span>
                </p>
                <p>
                  <span className="font-medium">訂單狀態：</span>
                  <span className="text-muted-foreground">
                    {orderStatusLabels[order.status as keyof typeof orderStatusLabels] ?? order.status}
                  </span>
                </p>
                <p>
                  <span className="font-medium">支付狀態：</span>
                  <span className="text-muted-foreground">
                    {paymentStatusLabels[order.paymentStatus as keyof typeof paymentStatusLabels] ?? order.paymentStatus}
                  </span>
                </p>
                <p>
                  <span className="font-medium">下單時間：</span>
                  <span className="text-muted-foreground">{formatOrderDate(order.createdAt, "zh")}</span>
                </p>
                <p>
                  <span className="font-medium">更新時間：</span>
                  <span className="text-muted-foreground">{formatOrderDate(order.updatedAt, "zh")}</span>
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>商品明細</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto rounded-md border">
                  <table className="min-w-[760px] w-full text-left text-sm">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="px-3 py-2 font-medium">商品</th>
                        <th className="px-3 py-2 font-medium">Slug</th>
                        <th className="px-3 py-2 font-medium">數量</th>
                        <th className="px-3 py-2 font-medium">單價</th>
                        <th className="px-3 py-2 font-medium">小計</th>
                      </tr>
                    </thead>
                    <tbody>
                      {order.items.map((item) => (
                        <tr key={item.id} className="border-t">
                          <td className="px-3 py-3">
                            <div className="flex min-w-0 items-center gap-3">
                              {item.imageUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={item.imageUrl}
                                  alt={item.productName}
                                  className="h-14 w-14 rounded-md border object-contain"
                                />
                              ) : (
                                <span className="h-14 w-14 rounded-md bg-muted" />
                              )}
                              <span className="font-medium">{item.productName}</span>
                            </div>
                          </td>
                          <td className="px-3 py-3">{item.productSlug || "-"}</td>
                          <td className="px-3 py-3">{item.quantity}</td>
                          <td className="px-3 py-3">
                            {formatOrderAmount(item.unitPrice, order.currency, "zh")}
                          </td>
                          <td className="px-3 py-3 font-medium">
                            {formatOrderAmount(item.totalPrice, order.currency, "zh")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>

          <aside className="space-y-5">
            <Card>
              <CardHeader>
                <CardTitle>修改狀態</CardTitle>
              </CardHeader>
              <CardContent>
                <form action={updateAdminOrderStatus} className="space-y-4">
                  <input type="hidden" name="id" value={order.id} />
                  <label className="block space-y-2 text-sm">
                    <span className="font-medium">訂單狀態</span>
                    <select
                      name="status"
                      defaultValue={order.status}
                      className="h-10 w-full rounded-md border bg-background px-3"
                    >
                      {orderStatusOptions.map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-2 text-sm">
                    <span className="font-medium">支付狀態</span>
                    <select
                      name="paymentStatus"
                      defaultValue={order.paymentStatus}
                      className="h-10 w-full rounded-md border bg-background px-3"
                    >
                      {paymentStatusOptions.map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <Button type="submit" className="w-full">保存狀態</Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>客戶信息</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p><span className="font-medium">姓名：</span>{order.name}</p>
                <p><span className="font-medium">Email：</span>{order.email}</p>
                <p><span className="font-medium">電話：</span>{order.phone || "-"}</p>
                <p><span className="font-medium">用戶 ID：</span>{order.userId || "-"}</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>收貨信息</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p><span className="font-medium">國家 / 地區：</span>{order.shippingCountry || "-"}</p>
                <p><span className="font-medium">州 / 省：</span>{order.shippingState || "-"}</p>
                <p><span className="font-medium">城市：</span>{order.shippingCity || "-"}</p>
                <p><span className="font-medium">詳細地址：</span>{order.shippingAddress || "-"}</p>
                <p><span className="font-medium">郵政編碼：</span>{order.shippingZip || "-"}</p>
                <p><span className="font-medium">訂單備註：</span>{order.customerNote || "-"}</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>金額匯總</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span>商品小計</span>
                  <span>{formatOrderAmount(order.subtotalAmount, order.currency, "zh")}</span>
                </div>
                <div className="flex justify-between">
                  <span>運費</span>
                  <span>{formatOrderAmount(order.shippingAmount, order.currency, "zh")}</span>
                </div>
                <div className="flex justify-between">
                  <span>稅費</span>
                  <span>{formatOrderAmount(order.taxAmount, order.currency, "zh")}</span>
                </div>
                <div className="flex justify-between border-t pt-3 text-base font-semibold">
                  <span>總計</span>
                  <span>{formatOrderAmount(order.totalAmount, order.currency, "zh")}</span>
                </div>
              </CardContent>
            </Card>
          </aside>
        </div>
      </div>
    </AdminShell>
  );
}
