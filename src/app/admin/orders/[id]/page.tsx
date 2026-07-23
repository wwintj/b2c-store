import Link from "next/link";
import { notFound } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";
import { AdminShell } from "@/components/admin-shell";
import { AdminToast } from "@/components/admin/admin-toast";
import { ManualMarkPaidForm } from "@/components/admin/manual-mark-paid-form";
import { OrderTrashButton } from "@/components/admin/order-trash-button";
import { RestoreOrderButton } from "@/components/admin/restore-order-button";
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
import { canMoveOrderToTrash } from "@/lib/admin/order-trash-policy";
import {
  isManualQrPaymentOrder,
  paymentProviderLabel,
  paymentReviewStatusClass,
  paymentReviewStatusLabel,
  safeAdminOrdersReturnTo
} from "@/lib/admin/orders-ui";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { formatOrderAmount, formatOrderDate } from "@/lib/order-format";
import { prisma } from "@/lib/prisma";

function paymentReferenceLabel(reference: string | null) {
  if (reference === "manual_qr") return "扫码支付 / 手动确认";
  return reference || "-";
}

export default async function AdminOrderDetailPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; error?: string; returnTo?: string }>;
}) {
  noStore();

  const [{ id }, { saved, error, returnTo: rawReturnTo }] = await Promise.all([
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

  const returnTo = safeAdminOrdersReturnTo(rawReturnTo);

  const errorMessages: Record<string, string> = {
    invalid_status: "请选择有效的订单状态与支付状态。",
    invalid_fields: "提交的信息不完整，请检查后重试。",
    invalid_fulfillment: "履约信息无效，请检查后重试。",
    deleted_order: "此订单已在回收站，不能再修改状态、备注或物流信息。",
    paid_status_irreversible: "该订单已经付款，普通状态编辑不能将其改回未付款。退款流程尚未启用，请先人工处理支付渠道退款并保留操作记录。",
    not_found: "订单不存在。",
    invalid_payment_review: "付款凭证审核信息无效。",
    missing_payment_proof: "此订单尚未提交付款凭证。"
  };
  const savedMessages: Record<string, string> = {
    status: "订单状态已保存。",
    management: "订单备注与物流信息已保存。",
    digital: "数字交付信息已保存。",
    service: "服务信息已保存。",
    payment_approved: "付款已确认。",
    payment_rejected: "付款凭证已拒绝。",
    manual_paid: "订单已手动标记为已支付。"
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
  const isManualQrOrder = isManualQrPaymentOrder(order);
  const canTrash = canMoveOrderToTrash(order);

  return (
    <AdminShell
      title="订单详情"
      description="查看订单内容、客户与收货信息，并手动更新订单与支付状态。"
      callbackUrl={`/admin/orders/${id}`}
    >
      <AdminToast
        type={error ? "error" : "success"}
        message={error ? errorMessages[error] ?? "操作失败，请稍后再试。" : saved ? savedMessages[saved] ?? "订单已保存。" : ""}
        clearQueryParams={["saved", "error"]}
      />

      <div className="space-y-5">
        <div className="flex flex-wrap justify-between gap-3">
          <Button asChild variant="outline">
            <Link href={returnTo}>返回订单列表</Link>
          </Button>
        </div>

        {isDeleted ? (
          <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            该订单已在回收站，移入时间：{order.deletedAt ? formatOrderDate(order.deletedAt, "zh") : "-"}
          </div>
        ) : null}

        <Card>
          <CardHeader><CardTitle>{isDeleted ? "回收站操作" : "危险操作"}</CardTitle></CardHeader>
          <CardContent>
            {isDeleted ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">该订单已在回收站，恢复不会改变订单、支付、库存或履约状态。</p>
                <RestoreOrderButton orderId={order.id} returnTo={returnTo} />
              </div>
            ) : canTrash ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">订单会从正常列表隐藏，但不会被永久删除。</p>
                <OrderTrashButton orderId={order.id} returnTo={returnTo} />
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">订单仍在付款或履约流程中。请先完成或取消订单，再移入回收站。</p>
            )}
          </CardContent>
        </Card>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-5">
            <Card>
              <CardHeader>
                <CardTitle>订单基础信息</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 text-sm md:grid-cols-2">
                <p>
                  <span className="font-medium">订单号：</span>
                  <span className="text-muted-foreground">{order.orderNumber}</span>
                </p>
                <p>
                  <span className="font-medium">总金额：</span>
                  <span className="text-muted-foreground">
                    {formatOrderAmount(order.totalAmount, order.currency, "zh")}
                  </span>
                </p>
                <p><span className="font-medium">订单币种：</span><span className="text-muted-foreground">{order.currency || "USD"}</span></p>
                <p><span className="font-medium">基础币种：</span><span className="text-muted-foreground">{order.baseCurrency || "USD"}</span></p>
                <p><span className="font-medium">汇率快照：</span><span className="text-muted-foreground">{order.exchangeRate?.toString() ?? (order.currency === "USD" ? "1" : "-")}</span></p>
                <p>
                  <span className="font-medium">订单状态：</span>
                  <span className="text-muted-foreground">
                    {orderStatusLabels[order.status as keyof typeof orderStatusLabels] ?? order.status}
                  </span>
                </p>
                <p>
                  <span className="font-medium">支付状态：</span>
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
                  <span className="font-medium">支付时间：</span>
                  <span className="text-muted-foreground">{order.paidAt ? formatOrderDate(order.paidAt, "zh") : "-"}</span>
                </p>
                <p>
                  <span className="font-medium">付款审核：</span>
                  <span className={`rounded-full px-2 py-1 text-xs ${paymentReviewStatusClass(order)}`}>
                    {paymentReviewStatusLabel(order)}
                  </span>
                </p>
                <p>
                  <span className="font-medium">库存扣减：</span>
                  <span className={order.inventoryDeductedAt ? "text-green-700" : "text-muted-foreground"}>
                    {order.inventoryDeductedAt ? `已扣减（${formatOrderDate(order.inventoryDeductedAt, "zh")}）` : "未扣减 / 已恢复"}
                  </span>
                </p>
                <p>
                  <span className="font-medium">下单时间：</span>
                  <span className="text-muted-foreground">{formatOrderDate(order.createdAt, "zh")}</span>
                </p>
                <p>
                  <span className="font-medium">更新时间：</span>
                  <span className="text-muted-foreground">{formatOrderDate(order.updatedAt, "zh")}</span>
                </p>
                <p>
                  <span className="font-medium">回收站状态：</span>
                  <span className={isDeleted ? "text-red-700" : "text-muted-foreground"}>
                    {isDeleted ? "已移入回收站" : "正常"}
                  </span>
                </p>
              </CardContent>
            </Card>

            {isManualQrOrder ? (
              <Card>
                <CardHeader>
                  <CardTitle>付款凭证审核</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 text-sm">
                  <div className="grid gap-3 md:grid-cols-2">
                    <p><span className="font-medium">付款方式：</span>{paymentProviderLabel(order.paymentProvider)}</p>
                    <p><span className="font-medium">付款状态：</span>{paymentStatusLabels[order.paymentStatus as keyof typeof paymentStatusLabels] ?? order.paymentStatus}</p>
                    <p>
                      <span className="font-medium">审核状态：</span>
                      <span className={`rounded-full px-2 py-1 text-xs ${paymentReviewStatusClass(order)}`}>
                        {paymentReviewStatusLabel(order)}
                      </span>
                    </p>
                    <p><span className="font-medium">提交时间：</span>{order.paymentSubmittedAt ? formatOrderDate(order.paymentSubmittedAt, "zh") : "-"}</p>
                    <p><span className="font-medium">审核时间：</span>{order.paymentReviewedAt ? formatOrderDate(order.paymentReviewedAt, "zh") : "-"}</p>
                  </div>
                  {order.paymentProofImageUrl ? (
                    <div>
                      <p className="mb-2 font-medium">客户付款截图</p>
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
                          打开付款凭证 PDF
                        </a>
                      ) : (
                        <a href={order.paymentProofImageUrl} target="_blank" rel="noopener noreferrer">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={order.paymentProofImageUrl}
                            alt="付款凭证"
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
                        ? "未上传付款凭证，已由管理员人工确认收款。"
                        : "客户尚未提交付款凭证，可由管理员人工确认收款。"}
                    </p>
                  )}
                  {order.paymentProofNote ? (
                    <div>
                      <p className="font-medium">客户备注</p>
                      <p className="mt-1 whitespace-pre-wrap rounded-md border bg-muted/30 p-3">{order.paymentProofNote}</p>
                    </div>
                  ) : null}
                  {order.paymentReviewNote ? (
                    <div>
                      <p className="font-medium">审核备注</p>
                      <p className="mt-1 whitespace-pre-wrap rounded-md border bg-muted/30 p-3">{order.paymentReviewNote}</p>
                    </div>
                  ) : null}
                  {!isDeleted && order.paymentReviewStatus === "submitted" ? (
                    <ReviewPaymentProofForm orderId={order.id} returnTo={returnTo} />
                  ) : null}
                </CardContent>
              </Card>
            ) : null}

            <Card>
              <CardHeader>
                <CardTitle>商品明细</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto rounded-md border">
                  <table className="min-w-[760px] w-full text-left text-sm">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="px-3 py-2 font-medium">商品</th>
                        <th className="px-3 py-2 font-medium">类型</th>
                        <th className="px-3 py-2 font-medium">Slug</th>
                        <th className="px-3 py-2 font-medium">数量</th>
                        <th className="px-3 py-2 font-medium">单价</th>
                        <th className="px-3 py-2 font-medium">小计</th>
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
                              ? "数字商品"
                              : item.productType === "service"
                                ? "服务商品"
                                : "实物商品"}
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
            {!isDeleted ? <Card>
              <CardHeader>
                <CardTitle>修改状态</CardTitle>
              </CardHeader>
              <CardContent>
                <form action={updateAdminOrderStatus} className="space-y-4">
                  <input type="hidden" name="id" value={order.id} />
                  <input type="hidden" name="returnTo" value={returnTo} />
                  <label className="block space-y-2 text-sm">
                    <span className="font-medium">订单状态</span>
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
                    <span className="font-medium">支付状态</span>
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
                    保存状态
                  </Button>
                  {order.paymentProvider === "stripe" || order.paymentProvider === "paypal" ? (
                    <p className="text-xs text-amber-700">
                      此订单由在线支付更新，请谨慎手动修改支付状态。
                    </p>
                  ) : null}
                  {order.paymentReference === "manual_qr" ? (
                    <p className="text-xs text-amber-700">
                      该订单使用扫码支付，请核对到账后再标记为已支付。
                    </p>
                  ) : null}
                  {isDeleted ? (
                    <p className="text-xs text-muted-foreground">回收站订单不能修改状态。</p>
                  ) : null}
                </form>
                {!isDeleted && order.paymentStatus !== "paid" ? (
                  <div className="mt-4 border-t pt-4">
                    <ManualMarkPaidForm orderId={order.id} returnTo={returnTo} />
                  </div>
                ) : null}
              </CardContent>
            </Card> : null}

            {!isDeleted && physicalItems.length ? (
              <Card>
                <CardHeader>
                  <CardTitle>物流 / 发货信息</CardTitle>
                </CardHeader>
                <CardContent>
                  <form action={updateAdminOrderManagement} className="space-y-4">
                    <input type="hidden" name="id" value={order.id} />
                    <input type="hidden" name="returnTo" value={returnTo} />
                    <input type="hidden" name="adminNote" value={order.adminNote || ""} />
                    <label className="block space-y-2 text-sm">
                      <span className="font-medium">物流承运商</span>
                      <input
                        name="trackingCarrier"
                        defaultValue={order.trackingCarrier || ""}
                        disabled={isDeleted}
                        placeholder="DHL / FedEx / UPS / 顺丰"
                        className="h-10 w-full rounded-md border bg-background px-3"
                      />
                    </label>

                    <label className="block space-y-2 text-sm">
                      <span className="font-medium">物流单号</span>
                      <input
                        name="trackingNumber"
                        defaultValue={order.trackingNumber || ""}
                        disabled={isDeleted}
                        className="h-10 w-full rounded-md border bg-background px-3"
                      />
                    </label>

                    <label className="block space-y-2 text-sm">
                      <span className="font-medium">物流追踪链接</span>
                      <input
                        name="trackingUrl"
                        type="url"
                        defaultValue={order.trackingUrl || ""}
                        disabled={isDeleted}
                        className="h-10 w-full rounded-md border bg-background px-3"
                      />
                    </label>

                    <label className="block space-y-2 text-sm">
                      <span className="font-medium">发货时间</span>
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
                          打开物流追踪
                        </a>
                      </Button>
                    ) : null}

                    <Button type="submit" className="w-full" disabled={isDeleted}>
                      保存发货信息与备注
                    </Button>
                  </form>
                </CardContent>
              </Card>
            ) : null}

            {!isDeleted && digitalItems.length ? (
              <Card>
                <CardHeader>
                  <CardTitle>数字交付信息</CardTitle>
                </CardHeader>
                <CardContent className="space-y-5">
                  {digitalItems.map((item) => (
                    <form
                      key={item.id}
                      action={updateAdminOrderItemFulfillment}
                      className="space-y-4 rounded-md border p-4"
                    >
                      <input type="hidden" name="id" value={order.id} />
                      <input type="hidden" name="returnTo" value={returnTo} />
                      <input type="hidden" name="itemId" value={item.id} />
                      <input type="hidden" name="fulfillmentType" value="digital" />
                      <div>
                        <p className="font-medium">{item.productName}</p>
                        <p className="text-xs text-muted-foreground">数字商品</p>
                      </div>

                      <label className="block space-y-2 text-sm">
                        <span className="font-medium">交付状态</span>
                        <select
                          name="digitalDeliveryStatus"
                          defaultValue={item.digitalDeliveryStatus || "pending"}
                          disabled={isDeleted}
                          className="h-10 w-full rounded-md border bg-background px-3"
                        >
                          <option value="pending">准备中</option>
                          <option value="delivered">已交付</option>
                          <option value="cancelled">已取消</option>
                        </select>
                      </label>

                      <label className="block space-y-2 text-sm">
                        <span className="font-medium">下载链接</span>
                        <input
                          name="digitalDownloadUrl"
                          type="url"
                          defaultValue={item.digitalDownloadUrl || ""}
                          disabled={isDeleted}
                          className="h-10 w-full rounded-md border bg-background px-3"
                        />
                      </label>

                      <label className="block space-y-2 text-sm">
                        <span className="font-medium">激活码 / 授权码</span>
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
                          <span className="font-medium">过期时间</span>
                          <input
                            name="digitalExpiresAt"
                            type="datetime-local"
                            defaultValue={dateInputValue(item.digitalExpiresAt)}
                            disabled={isDeleted}
                            className="h-10 w-full rounded-md border bg-background px-3"
                          />
                        </label>
                        <label className="block space-y-2 text-sm">
                          <span className="font-medium">交付时间</span>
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
                        <span className="font-medium">交付备注</span>
                        <textarea
                          name="digitalDeliveryNote"
                          defaultValue={item.digitalDeliveryNote || ""}
                          disabled={isDeleted}
                          rows={3}
                          className="w-full rounded-md border bg-background px-3 py-2"
                        />
                      </label>

                      <Button type="submit" className="w-full" disabled={isDeleted}>
                        保存数字交付
                      </Button>
                    </form>
                  ))}
                </CardContent>
              </Card>
            ) : null}

            {!isDeleted && serviceItems.length ? (
              <Card>
                <CardHeader>
                  <CardTitle>服务信息</CardTitle>
                </CardHeader>
                <CardContent className="space-y-5">
                  {serviceItems.map((item) => (
                    <form
                      key={item.id}
                      action={updateAdminOrderItemFulfillment}
                      className="space-y-4 rounded-md border p-4"
                    >
                      <input type="hidden" name="id" value={order.id} />
                      <input type="hidden" name="returnTo" value={returnTo} />
                      <input type="hidden" name="itemId" value={item.id} />
                      <input type="hidden" name="fulfillmentType" value="service" />
                      <div>
                        <p className="font-medium">{item.productName}</p>
                        <p className="text-xs text-muted-foreground">服务商品</p>
                      </div>

                      <label className="block space-y-2 text-sm">
                        <span className="font-medium">服务状态</span>
                        <select
                          name="serviceStatus"
                          defaultValue={item.serviceStatus || "pending"}
                          disabled={isDeleted}
                          className="h-10 w-full rounded-md border bg-background px-3"
                        >
                          <option value="pending">待确认</option>
                          <option value="scheduled">已预约</option>
                          <option value="in_progress">进行中</option>
                          <option value="completed">已完成</option>
                          <option value="cancelled">已取消</option>
                        </select>
                      </label>

                      <div className="grid gap-4 md:grid-cols-2">
                        <label className="block space-y-2 text-sm">
                          <span className="font-medium">预约时间</span>
                          <input
                            name="serviceScheduledAt"
                            type="datetime-local"
                            defaultValue={dateInputValue(item.serviceScheduledAt)}
                            disabled={isDeleted}
                            className="h-10 w-full rounded-md border bg-background px-3"
                          />
                        </label>
                        <label className="block space-y-2 text-sm">
                          <span className="font-medium">完成时间</span>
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
                        <span className="font-medium">服务备注</span>
                        <textarea
                          name="serviceNote"
                          defaultValue={item.serviceNote || ""}
                          disabled={isDeleted}
                          rows={3}
                          className="w-full rounded-md border bg-background px-3 py-2"
                        />
                      </label>

                      <Button type="submit" className="w-full" disabled={isDeleted}>
                        保存服务信息
                      </Button>
                    </form>
                  ))}
                </CardContent>
              </Card>
            ) : null}

            {!isDeleted ? <Card>
              <CardHeader>
                <CardTitle>管理员备注</CardTitle>
              </CardHeader>
              <CardContent>
                <form action={updateAdminOrderManagement} className="space-y-4">
                  <input type="hidden" name="id" value={order.id} />
                  <input type="hidden" name="returnTo" value={returnTo} />
                  <input type="hidden" name="trackingCarrier" value={order.trackingCarrier || ""} />
                  <input type="hidden" name="trackingNumber" value={order.trackingNumber || ""} />
                  <input type="hidden" name="trackingUrl" value={order.trackingUrl || ""} />
                  <input type="hidden" name="shippedAt" value={shippedAtValue} />
                  <textarea
                    name="adminNote"
                    defaultValue={order.adminNote || ""}
                    disabled={isDeleted}
                    rows={5}
                    placeholder="此备注仅后台可见，前台客户不可见。"
                    className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                  />
                  <Button type="submit" className="w-full" disabled={isDeleted}>
                    保存管理员备注
                  </Button>
                </form>
              </CardContent>
            </Card> : null}

            <Card>
              <CardHeader>
                <CardTitle>客户信息</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p><span className="font-medium">姓名：</span>{order.name}</p>
                <p><span className="font-medium">Email：</span>{order.email}</p>
                <p><span className="font-medium">电话：</span>{order.phone || "-"}</p>
                <p><span className="font-medium">用户 ID：</span>{order.userId || "-"}</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>收货信息</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p><span className="font-medium">国家 / 地区：</span>{order.shippingCountry || "-"}</p>
                <p><span className="font-medium">州 / 省：</span>{order.shippingState || "-"}</p>
                <p><span className="font-medium">城市：</span>{order.shippingCity || "-"}</p>
                <p><span className="font-medium">詳細地址：</span>{order.shippingAddress || "-"}</p>
                <p><span className="font-medium">邮政编码：</span>{order.shippingZip || "-"}</p>
                <p><span className="font-medium">订单备注：</span>{order.customerNote || "-"}</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>金额汇总</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span>商品小计</span>
                  <span>{formatOrderAmount(order.subtotalAmount, order.currency, "zh")}</span>
                </div>
                <div className="flex justify-between">
                  <span>运费</span>
                  <span>{formatOrderAmount(order.shippingAmount, order.currency, "zh")}</span>
                </div>
                <div className="flex justify-between">
                  <span>税费</span>
                  <span>{formatOrderAmount(order.taxAmount, order.currency, "zh")}</span>
                </div>
                {Number(order.discountAmount) > 0 ? (
                  <div className="flex justify-between text-green-700">
                    <span>
                      优惠折扣
                      {order.couponCode ? `（${order.couponCode}）` : ""}
                    </span>
                    <span>-{formatOrderAmount(order.discountAmount, order.currency, "zh")}</span>
                  </div>
                ) : null}
                <div className="flex justify-between border-t pt-3 text-base font-semibold">
                  <span>总计</span>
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
