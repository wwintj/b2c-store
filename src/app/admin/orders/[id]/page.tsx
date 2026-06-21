import Link from "next/link";
import { notFound } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";
import { AdminShell } from "@/components/admin-shell";
import { AdminToast } from "@/components/admin/admin-toast";
import { DeleteOrderButton } from "@/components/admin/delete-order-button";
import { ManualMarkPaidForm } from "@/components/admin/manual-mark-paid-form";
import { ReviewPaymentProofForm } from "@/components/admin/review-payment-proof-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  updateAdminOrderItemFulfillment,
  updateAdminOrderManagement,
  updateAdminOrderStatus
} from "@/lib/admin/order-actions";
import {
  orderStatusLabels,
  orderStatusOptions,
  paymentStatusLabels,
  paymentStatusOptions
} from "@/lib/admin/order-status";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { formatOrderAmount, formatOrderDate } from "@/lib/order-format";
import { prisma } from "@/lib/prisma";

function paymentProviderLabel(provider: string | null) {
  if (provider === "stripe") return "Stripe";
  if (provider === "paypal") return "PayPal";
  if (provider === "alipay") return "支付寶";
  if (provider === "wechat_pay") return "微信支付";
  return "-";
}

function paymentReferenceLabel(reference: string | null) {
  if (reference === "manual_qr") return "掃碼支付 / 手動確認";
  return reference || "-";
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
    deleted_order: "此訂單已刪除，不能再修改狀態、備註或物流資訊。",
    not_found: "訂單不存在。",
    invalid_payment_review: "付款憑證審核資料無效。",
    missing_payment_proof: "此訂單尚未提交付款憑證。"
  };
  const savedMessages: Record<string, string> = {
    status: "訂單狀態已保存。",
    management: "訂單備註與物流資訊已保存。",
    digital: "數字交付信息已保存。",
    service: "服務信息已保存。",
    payment_approved: "付款已確認。",
    payment_rejected: "付款憑證已拒絕。",
    manual_paid: "訂單已手動標記為已支付。"
  };
  const isDeleted = Boolean(order.deletedAt);
  const shippedAtValue = order.shippedAt
    ? order.shippedAt.toISOString().slice(0, 16)
    : "";
  const dateInputValue = (date: Date | null) =>
    date ? date.toISOString().slice(0, 16) : "";
  const physicalItems = order.items.filter((item) => item.productType === "physical");
  const digitalItems = order.items.filter((item) => item.productType === "digital");
  const serviceItems = order.items.filter((item) => item.productType === "service");
  const isManualQrOrder =
    order.paymentReference === "manual_qr" &&
    (order.paymentProvider === "alipay" || order.paymentProvider === "wechat_pay");

  return (
    <AdminShell
      title="訂單詳情"
      description="查看訂單內容、客戶與收貨資訊，並手動更新訂單與支付狀態。"
      callbackUrl={`/admin/orders/${id}`}
    >
      <AdminToast
        type={error ? "error" : "success"}
        message={error ? errorMessages[error] ?? "操作失敗，請稍後再試。" : saved ? savedMessages[saved] ?? "訂單已保存。" : ""}
      />

      <div className="space-y-5">
        <div className="flex flex-wrap justify-between gap-3">
          <Button asChild variant="outline">
            <Link href="/admin/orders">返回訂單列表</Link>
          </Button>
          {!isDeleted ? <DeleteOrderButton id={order.id} label="刪除訂單" /> : null}
        </div>

        {isDeleted ? (
          <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            此訂單已刪除，刪除時間：{order.deletedAt ? formatOrderDate(order.deletedAt, "zh") : "-"}
          </div>
        ) : null}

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
                <p><span className="font-medium">订单币种：</span><span className="text-muted-foreground">{order.currency || "USD"}</span></p>
                <p><span className="font-medium">基础币种：</span><span className="text-muted-foreground">{order.baseCurrency || "USD"}</span></p>
                <p><span className="font-medium">汇率快照：</span><span className="text-muted-foreground">{order.exchangeRate?.toString() ?? (order.currency === "USD" ? "1" : "-")}</span></p>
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
                  <span className="font-medium">支付方式：</span>
                  <span className="text-muted-foreground">{paymentProviderLabel(order.paymentProvider)}</span>
                </p>
                <p>
                  <span className="font-medium">支付流水：</span>
                  <span className="text-muted-foreground">{paymentReferenceLabel(order.paymentReference)}</span>
                </p>
                <p>
                  <span className="font-medium">支付時間：</span>
                  <span className="text-muted-foreground">{order.paidAt ? formatOrderDate(order.paidAt, "zh") : "-"}</span>
                </p>
                <p>
                  <span className="font-medium">付款審核：</span>
                  <span className={`rounded-full px-2 py-1 text-xs ${paymentReviewStatusClass(order.paymentReviewStatus)}`}>
                    {paymentReviewStatusLabel(order.paymentReviewStatus)}
                  </span>
                </p>
                <p>
                  <span className="font-medium">庫存扣減：</span>
                  <span className={order.inventoryDeductedAt ? "text-green-700" : "text-muted-foreground"}>
                    {order.inventoryDeductedAt ? `已扣減（${formatOrderDate(order.inventoryDeductedAt, "zh")}）` : "未扣減 / 已恢復"}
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
                <p>
                  <span className="font-medium">刪除狀態：</span>
                  <span className={isDeleted ? "text-red-700" : "text-muted-foreground"}>
                    {isDeleted ? "已刪除" : "正常"}
                  </span>
                </p>
              </CardContent>
            </Card>

            {isManualQrOrder ? (
              <Card>
                <CardHeader>
                  <CardTitle>付款憑證審核</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 text-sm">
                  <div className="grid gap-3 md:grid-cols-2">
                    <p><span className="font-medium">付款方式：</span>{paymentProviderLabel(order.paymentProvider)}</p>
                    <p><span className="font-medium">付款狀態：</span>{paymentStatusLabels[order.paymentStatus as keyof typeof paymentStatusLabels] ?? order.paymentStatus}</p>
                    <p>
                      <span className="font-medium">審核狀態：</span>
                      <span className={`rounded-full px-2 py-1 text-xs ${paymentReviewStatusClass(order.paymentReviewStatus)}`}>
                        {paymentReviewStatusLabel(order.paymentReviewStatus)}
                      </span>
                    </p>
                    <p><span className="font-medium">提交時間：</span>{order.paymentSubmittedAt ? formatOrderDate(order.paymentSubmittedAt, "zh") : "-"}</p>
                    <p><span className="font-medium">審核時間：</span>{order.paymentReviewedAt ? formatOrderDate(order.paymentReviewedAt, "zh") : "-"}</p>
                  </div>
                  {order.paymentProofImageUrl ? (
                    <div>
                      <p className="mb-2 font-medium">客戶付款截圖</p>
                      {order.paymentProofOriginalFileName ? (
                        <p className="mb-2 text-xs text-muted-foreground">
                          原始文件名：{order.paymentProofOriginalFileName}
                        </p>
                      ) : null}
                      {order.paymentProofMimeType === "application/pdf" ? (
                        <a
                          href={order.paymentProofImageUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted"
                        >
                          打開付款憑證 PDF
                        </a>
                      ) : (
                        <a href={order.paymentProofImageUrl} target="_blank" rel="noopener noreferrer">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={order.paymentProofImageUrl}
                            alt="付款憑證"
                            className="max-h-96 rounded-lg border object-contain"
                          />
                        </a>
                      )}
                    </div>
                  ) : (
                    <p className={`rounded-md border p-3 ${
                      order.paymentStatus === "paid" && order.paymentReviewStatus === "approved"
                        ? "border-green-200 bg-green-50 text-green-700"
                        : "bg-muted/40 text-muted-foreground"
                    }`}>
                      {order.paymentStatus === "paid" && order.paymentReviewStatus === "approved"
                        ? "未上傳付款憑證，已由管理員人工確認收款。"
                        : "客戶尚未提交付款憑證，可由管理員人工確認收款。"}
                    </p>
                  )}
                  {order.paymentProofNote ? (
                    <div>
                      <p className="font-medium">客戶備註</p>
                      <p className="mt-1 whitespace-pre-wrap rounded-md border bg-muted/30 p-3">{order.paymentProofNote}</p>
                    </div>
                  ) : null}
                  {order.paymentReviewNote ? (
                    <div>
                      <p className="font-medium">審核備註</p>
                      <p className="mt-1 whitespace-pre-wrap rounded-md border bg-muted/30 p-3">{order.paymentReviewNote}</p>
                    </div>
                  ) : null}
                  {!isDeleted && order.paymentReviewStatus === "submitted" ? (
                    <ReviewPaymentProofForm orderId={order.id} />
                  ) : null}
                </CardContent>
              </Card>
            ) : null}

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
                        <th className="px-3 py-2 font-medium">類型</th>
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
                          <td className="px-3 py-3">
                            {item.productType === "digital"
                              ? "虛擬商品"
                              : item.productType === "service"
                                ? "服務商品"
                                : "實物商品"}
                          </td>
                          <td className="px-3 py-3">{item.productSlug || "-"}</td>
                          <td className="px-3 py-3">{item.quantity}</td>
                          <td className="px-3 py-3">
                            <div>{formatOrderAmount(item.unitPrice, item.currency || order.currency, "zh")}</div>
                            <div className="text-xs text-muted-foreground">{item.priceSource === "manual" ? "手动价格" : item.priceSource === "exchange_rate" ? "汇率换算" : "基础价格"}</div>
                          </td>
                          <td className="px-3 py-3 font-medium">
                            {formatOrderAmount(item.totalPrice, item.currency || order.currency, "zh")}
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
                      disabled={isDeleted}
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
                      disabled={isDeleted}
                      className="h-10 w-full rounded-md border bg-background px-3"
                    >
                      {paymentStatusOptions.map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <Button type="submit" className="w-full" disabled={isDeleted}>
                    保存狀態
                  </Button>
                  {order.paymentProvider === "stripe" || order.paymentProvider === "paypal" ? (
                    <p className="text-xs text-amber-700">
                      此訂單由在線支付更新，請謹慎手動修改支付狀態。
                    </p>
                  ) : null}
                  {order.paymentReference === "manual_qr" ? (
                    <p className="text-xs text-amber-700">
                      該訂單使用掃碼支付，請核對到賬後再標記為已支付。
                    </p>
                  ) : null}
                  {isDeleted ? (
                    <p className="text-xs text-muted-foreground">已刪除訂單不能修改狀態。</p>
                  ) : null}
                </form>
                {!isDeleted && order.paymentStatus !== "paid" ? (
                  <div className="mt-4 border-t pt-4">
                    <ManualMarkPaidForm orderId={order.id} />
                  </div>
                ) : null}
              </CardContent>
            </Card>

            {physicalItems.length ? (
              <Card>
                <CardHeader>
                  <CardTitle>物流 / 發貨信息</CardTitle>
                </CardHeader>
                <CardContent>
                  <form action={updateAdminOrderManagement} className="space-y-4">
                    <input type="hidden" name="id" value={order.id} />
                    <input type="hidden" name="adminNote" value={order.adminNote || ""} />
                    <label className="block space-y-2 text-sm">
                      <span className="font-medium">物流承運商</span>
                      <input
                        name="trackingCarrier"
                        defaultValue={order.trackingCarrier || ""}
                        disabled={isDeleted}
                        placeholder="DHL / FedEx / UPS / 順豐"
                        className="h-10 w-full rounded-md border bg-background px-3"
                      />
                    </label>

                    <label className="block space-y-2 text-sm">
                      <span className="font-medium">物流單號</span>
                      <input
                        name="trackingNumber"
                        defaultValue={order.trackingNumber || ""}
                        disabled={isDeleted}
                        className="h-10 w-full rounded-md border bg-background px-3"
                      />
                    </label>

                    <label className="block space-y-2 text-sm">
                      <span className="font-medium">物流追蹤連結</span>
                      <input
                        name="trackingUrl"
                        type="url"
                        defaultValue={order.trackingUrl || ""}
                        disabled={isDeleted}
                        className="h-10 w-full rounded-md border bg-background px-3"
                      />
                    </label>

                    <label className="block space-y-2 text-sm">
                      <span className="font-medium">發貨時間</span>
                      <input
                        name="shippedAt"
                        type="datetime-local"
                        defaultValue={shippedAtValue}
                        disabled={isDeleted}
                        className="h-10 w-full rounded-md border bg-background px-3"
                      />
                    </label>

                    {order.trackingUrl ? (
                      <Button asChild variant="outline" className="w-full">
                        <a href={order.trackingUrl} target="_blank" rel="noopener noreferrer">
                          打開物流追蹤
                        </a>
                      </Button>
                    ) : null}

                    <Button type="submit" className="w-full" disabled={isDeleted}>
                      保存發貨信息與備註
                    </Button>
                  </form>
                </CardContent>
              </Card>
            ) : null}

            {digitalItems.length ? (
              <Card>
                <CardHeader>
                  <CardTitle>數字交付信息</CardTitle>
                </CardHeader>
                <CardContent className="space-y-5">
                  {digitalItems.map((item) => (
                    <form
                      key={item.id}
                      action={updateAdminOrderItemFulfillment}
                      className="space-y-4 rounded-md border p-4"
                    >
                      <input type="hidden" name="id" value={order.id} />
                      <input type="hidden" name="itemId" value={item.id} />
                      <input type="hidden" name="fulfillmentType" value="digital" />
                      <div>
                        <p className="font-medium">{item.productName}</p>
                        <p className="text-xs text-muted-foreground">虛擬商品</p>
                      </div>

                      <label className="block space-y-2 text-sm">
                        <span className="font-medium">交付狀態</span>
                        <select
                          name="digitalDeliveryStatus"
                          defaultValue={item.digitalDeliveryStatus || "pending"}
                          disabled={isDeleted}
                          className="h-10 w-full rounded-md border bg-background px-3"
                        >
                          <option value="pending">準備中</option>
                          <option value="delivered">已交付</option>
                          <option value="cancelled">已取消</option>
                        </select>
                      </label>

                      <label className="block space-y-2 text-sm">
                        <span className="font-medium">下載連結</span>
                        <input
                          name="digitalDownloadUrl"
                          type="url"
                          defaultValue={item.digitalDownloadUrl || ""}
                          disabled={isDeleted}
                          className="h-10 w-full rounded-md border bg-background px-3"
                        />
                      </label>

                      <label className="block space-y-2 text-sm">
                        <span className="font-medium">激活碼 / 授權碼</span>
                        <textarea
                          name="digitalLicenseKey"
                          defaultValue={item.digitalLicenseKey || ""}
                          disabled={isDeleted}
                          rows={3}
                          className="w-full rounded-md border bg-background px-3 py-2"
                        />
                      </label>

                      <div className="grid gap-4 md:grid-cols-2">
                        <label className="block space-y-2 text-sm">
                          <span className="font-medium">過期時間</span>
                          <input
                            name="digitalExpiresAt"
                            type="datetime-local"
                            defaultValue={dateInputValue(item.digitalExpiresAt)}
                            disabled={isDeleted}
                            className="h-10 w-full rounded-md border bg-background px-3"
                          />
                        </label>
                        <label className="block space-y-2 text-sm">
                          <span className="font-medium">交付時間</span>
                          <input
                            name="digitalDeliveredAt"
                            type="datetime-local"
                            defaultValue={dateInputValue(item.digitalDeliveredAt)}
                            disabled={isDeleted}
                            className="h-10 w-full rounded-md border bg-background px-3"
                          />
                        </label>
                      </div>

                      <label className="block space-y-2 text-sm">
                        <span className="font-medium">交付備註</span>
                        <textarea
                          name="digitalDeliveryNote"
                          defaultValue={item.digitalDeliveryNote || ""}
                          disabled={isDeleted}
                          rows={3}
                          className="w-full rounded-md border bg-background px-3 py-2"
                        />
                      </label>

                      <Button type="submit" className="w-full" disabled={isDeleted}>
                        保存數字交付
                      </Button>
                    </form>
                  ))}
                </CardContent>
              </Card>
            ) : null}

            {serviceItems.length ? (
              <Card>
                <CardHeader>
                  <CardTitle>服務信息</CardTitle>
                </CardHeader>
                <CardContent className="space-y-5">
                  {serviceItems.map((item) => (
                    <form
                      key={item.id}
                      action={updateAdminOrderItemFulfillment}
                      className="space-y-4 rounded-md border p-4"
                    >
                      <input type="hidden" name="id" value={order.id} />
                      <input type="hidden" name="itemId" value={item.id} />
                      <input type="hidden" name="fulfillmentType" value="service" />
                      <div>
                        <p className="font-medium">{item.productName}</p>
                        <p className="text-xs text-muted-foreground">服務商品</p>
                      </div>

                      <label className="block space-y-2 text-sm">
                        <span className="font-medium">服務狀態</span>
                        <select
                          name="serviceStatus"
                          defaultValue={item.serviceStatus || "pending"}
                          disabled={isDeleted}
                          className="h-10 w-full rounded-md border bg-background px-3"
                        >
                          <option value="pending">待確認</option>
                          <option value="scheduled">已預約</option>
                          <option value="in_progress">進行中</option>
                          <option value="completed">已完成</option>
                          <option value="cancelled">已取消</option>
                        </select>
                      </label>

                      <div className="grid gap-4 md:grid-cols-2">
                        <label className="block space-y-2 text-sm">
                          <span className="font-medium">預約時間</span>
                          <input
                            name="serviceScheduledAt"
                            type="datetime-local"
                            defaultValue={dateInputValue(item.serviceScheduledAt)}
                            disabled={isDeleted}
                            className="h-10 w-full rounded-md border bg-background px-3"
                          />
                        </label>
                        <label className="block space-y-2 text-sm">
                          <span className="font-medium">完成時間</span>
                          <input
                            name="serviceCompletedAt"
                            type="datetime-local"
                            defaultValue={dateInputValue(item.serviceCompletedAt)}
                            disabled={isDeleted}
                            className="h-10 w-full rounded-md border bg-background px-3"
                          />
                        </label>
                      </div>

                      <label className="block space-y-2 text-sm">
                        <span className="font-medium">服務備註</span>
                        <textarea
                          name="serviceNote"
                          defaultValue={item.serviceNote || ""}
                          disabled={isDeleted}
                          rows={3}
                          className="w-full rounded-md border bg-background px-3 py-2"
                        />
                      </label>

                      <Button type="submit" className="w-full" disabled={isDeleted}>
                        保存服務信息
                      </Button>
                    </form>
                  ))}
                </CardContent>
              </Card>
            ) : null}

            <Card>
              <CardHeader>
                <CardTitle>管理員備註</CardTitle>
              </CardHeader>
              <CardContent>
                <form action={updateAdminOrderManagement} className="space-y-4">
                  <input type="hidden" name="id" value={order.id} />
                  <input type="hidden" name="trackingCarrier" value={order.trackingCarrier || ""} />
                  <input type="hidden" name="trackingNumber" value={order.trackingNumber || ""} />
                  <input type="hidden" name="trackingUrl" value={order.trackingUrl || ""} />
                  <input type="hidden" name="shippedAt" value={shippedAtValue} />
                  <textarea
                    name="adminNote"
                    defaultValue={order.adminNote || ""}
                    disabled={isDeleted}
                    rows={5}
                    placeholder="此備註僅後台可見，前台客戶不可見。"
                    className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                  />
                  <Button type="submit" className="w-full" disabled={isDeleted}>
                    保存管理員備註
                  </Button>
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
                {Number(order.discountAmount) > 0 ? (
                  <div className="flex justify-between text-green-700">
                    <span>
                      優惠折扣
                      {order.couponCode ? `（${order.couponCode}）` : ""}
                    </span>
                    <span>-{formatOrderAmount(order.discountAmount, order.currency, "zh")}</span>
                  </div>
                ) : null}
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
