import Link from "next/link";
import { unstable_noStore as noStore } from "next/cache";
import type { Prisma } from "@prisma/client";
import { AdminShell } from "@/components/admin-shell";
import { AdminToast } from "@/components/admin/admin-toast";
import { RestoreOrderButton } from "@/components/admin/restore-order-button";
import { Button } from "@/components/ui/button";
import { orderStatusLabels, paymentStatusLabels } from "@/lib/admin/order-status";
import {
  adminOrderCreatedAtRange,
  adminOrderStatuses,
  buildAdminOrdersResultsHref,
  buildAdminOrdersReturnTo,
  countActiveOrderAdvancedFilters,
  hasActiveOrderAdvancedFilters,
  isManualQrPaymentOrder,
  orderStatusClass,
  parseAdminOrderFilters,
  paymentProviderLabel,
  paymentReviewStatusClass,
  paymentReviewStatusLabel,
  paymentStatusClass,
  toggleAdminOrderPaymentReview,
  toggleAdminOrderPaymentStatus,
  toggleAdminOrderStatus,
  type AdminOrderFilters
} from "@/lib/admin/orders-ui";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { formatOrderAmount, formatOrderDate } from "@/lib/order-format";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/settings/site-settings";

type SearchParams = Record<string, string | string[] | undefined> & {
  error?: string;
  trashedSuccess?: string;
  restoredSuccess?: string;
};

const manualQrWhere: Prisma.OrderWhereInput = {
  paymentReference: "manual_qr",
  paymentProvider: { in: ["alipay", "wechat_pay"] }
};

function paymentReviewWhere(paymentReview: AdminOrderFilters["paymentReview"]): Prisma.OrderWhereInput | undefined {
  if (paymentReview === "all") return undefined;
  if (paymentReview === "not_applicable") {
    return {
      OR: [
        { paymentReference: null },
        { paymentReference: { not: "manual_qr" } },
        { paymentProvider: null },
        { paymentProvider: { notIn: ["alipay", "wechat_pay"] } }
      ]
    };
  }
  if (paymentReview === "none") {
    return {
      AND: [manualQrWhere, { OR: [{ paymentReviewStatus: null }, { paymentReviewStatus: "none" }] }]
    };
  }
  return { AND: [manualQrWhere, { paymentReviewStatus: paymentReview }] };
}

function buildOrderWhere(
  filters: AdminOrderFilters,
  timeZone: string,
  options: {
    includeStatus?: boolean;
    includeDeleted?: boolean;
    includePaymentStatus?: boolean;
    includePaymentReview?: boolean;
  } = {}
): Prisma.OrderWhereInput {
  const clauses: Prisma.OrderWhereInput[] = [];
  const includeStatus = options.includeStatus !== false;
  const includeDeleted = options.includeDeleted !== false;
  const includePaymentStatus = options.includePaymentStatus !== false;
  const includePaymentReview = options.includePaymentReview !== false;

  if (filters.q) {
    clauses.push({
      OR: [
        { orderNumber: { contains: filters.q } },
        { name: { contains: filters.q } },
        { email: { contains: filters.q } },
        { phone: { contains: filters.q } },
        { couponCode: { contains: filters.q } },
        { trackingNumber: { contains: filters.q } },
        { paymentReference: { contains: filters.q } }
      ]
    });
  }
  if (includeStatus && filters.status !== "all") clauses.push({ status: filters.status });
  if (includePaymentStatus && filters.paymentStatus !== "all") clauses.push({ paymentStatus: filters.paymentStatus });
  if (filters.paymentProvider !== "all") clauses.push({ paymentProvider: filters.paymentProvider });
  if (includePaymentReview) {
    const reviewWhere = paymentReviewWhere(filters.paymentReview);
    if (reviewWhere) clauses.push(reviewWhere);
  }
  const createdAt = adminOrderCreatedAtRange(filters, timeZone);
  if (createdAt && Object.keys(createdAt).length) clauses.push({ createdAt });
  if (includeDeleted) clauses.push(filters.deleted === "deleted" ? { deletedAt: { not: null } } : { deletedAt: null });
  return clauses.length ? { AND: clauses } : {};
}

function orderBy(sort: AdminOrderFilters["sort"]): Prisma.OrderOrderByWithRelationInput[] {
  if (sort === "oldest") return [{ createdAt: "asc" }, { id: "asc" }];
  if (sort === "recently_updated") return [{ updatedAt: "desc" }, { createdAt: "desc" }];
  return [{ createdAt: "desc" }, { id: "desc" }];
}

function productTypeLabel(type: string | undefined) {
  if (type === "digital") return "数字商品";
  if (type === "service") return "服务商品";
  return type ? "实物商品" : "暂无商品";
}

function pageWindow(page: number, totalPages: number) {
  const start = Math.max(1, Math.min(page - 2, totalPages - 4));
  const end = Math.min(totalPages, Math.max(page + 2, 5));
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

function activeFilterSummary(filters: AdminOrderFilters) {
  const labels: string[] = [];
  if (filters.deleted === "deleted") labels.push("回收站");
  if (filters.status !== "all") labels.push(orderStatusLabels[filters.status]);
  if (filters.paymentStatus !== "all") labels.push(paymentStatusLabels[filters.paymentStatus]);
  if (filters.paymentProvider !== "all") labels.push(paymentProviderLabel(filters.paymentProvider));
  if (filters.paymentReview !== "all") {
    labels.push({
      not_applicable: "付款审核不适用",
      none: "付款凭证未提交",
      submitted: "付款待审核",
      approved: "付款审核已通过",
      rejected: "付款审核已拒绝"
    }[filters.paymentReview]);
  }
  if (filters.dateFrom || filters.dateTo) labels.push(`${filters.dateFrom || "不限"} 至 ${filters.dateTo || "不限"}`);
  if (filters.q) labels.push(`搜索“${filters.q}”`);
  return labels.length ? labels.join(" · ") : "全部正常订单";
}

export default async function AdminOrdersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  noStore();
  await requireSuperAdmin("/admin/orders");

  const rawParams = await searchParams;
  const filters = parseAdminOrderFilters(rawParams);
  const settings = await getSiteSettings();
  const timeZone = settings.siteTimeZone;
  const where = buildOrderWhere(filters, timeZone);
  const statusBaseWhere = buildOrderWhere(
    { ...filters, status: "all", deleted: "active" },
    timeZone,
    { includeStatus: false }
  );
  const trashBaseWhere = buildOrderWhere(
    { ...filters, status: "all", deleted: "deleted" },
    timeZone,
    { includeStatus: false }
  );
  const unpaidWhere = buildOrderWhere(
    { ...filters, deleted: "active", paymentStatus: "unpaid" },
    timeZone,
    { includePaymentStatus: false }
  );
  const reviewReminderBase = buildOrderWhere(
    { ...filters, deleted: "active", paymentReview: "all" },
    timeZone,
    { includePaymentReview: false }
  );

  const [totalMatching, groupedStatuses, trashCount, unpaidCount, paymentReviewCount] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.groupBy({ by: ["status"], where: statusBaseWhere, _count: { _all: true } }),
    prisma.order.count({ where: trashBaseWhere }),
    prisma.order.count({ where: unpaidWhere }),
    prisma.order.count({
      where: { AND: [reviewReminderBase, manualQrWhere, { paymentReviewStatus: "submitted" }] }
    })
  ]);

  const totalPages = Math.max(1, Math.ceil(totalMatching / filters.pageSize));
  const page = Math.min(filters.page, totalPages);
  const effectiveFilters = { ...filters, page };
  const orders = await prisma.order.findMany({
    where,
    orderBy: orderBy(filters.sort),
    skip: (page - 1) * filters.pageSize,
    take: filters.pageSize,
    select: {
      id: true,
      orderNumber: true,
      name: true,
      email: true,
      phone: true,
      status: true,
      paymentStatus: true,
      paymentProvider: true,
      paymentReference: true,
      paymentReviewStatus: true,
      couponCode: true,
      discountAmount: true,
      totalAmount: true,
      currency: true,
      trackingNumber: true,
      createdAt: true,
      updatedAt: true,
      deletedAt: true,
      _count: { select: { items: true } },
      items: {
        orderBy: { createdAt: "asc" },
        take: 1,
        select: { productName: true, productType: true, quantity: true }
      }
    }
  });

  const statusCounts = Object.fromEntries(adminOrderStatuses.map((status) => [status, 0])) as Record<(typeof adminOrderStatuses)[number], number>;
  let activeCount = 0;
  for (const group of groupedStatuses) {
    activeCount += group._count._all;
    if (adminOrderStatuses.includes(group.status as (typeof adminOrderStatuses)[number])) {
      statusCounts[group.status as (typeof adminOrderStatuses)[number]] = group._count._all;
    }
  }

  const returnTo = buildAdminOrdersReturnTo(effectiveFilters);
  const advancedCount = countActiveOrderAdvancedFilters(filters);
  const hasAdvanced = hasActiveOrderAdvancedFilters(filters);
  const errorMessages: Record<string, string> = {
    invalid_fields: "订单操作信息不完整，请重试。",
    not_found: "订单不存在或已被移除。",
    already_deleted: "订单已经在回收站中。",
    not_deleted: "订单不在回收站中。",
    order_not_archivable: "此订单仍在付款或履约流程中，不能移入回收站。请先完成或取消订单。",
    payment_completed_during_action: "订单状态已发生变化，当前订单已经付款，不能移入回收站。请刷新页面后重新操作。",
    operation_failed: "操作失败，请稍后重试。"
  };
  const error = typeof rawParams.error === "string" ? rawParams.error : "";
  const toastMessage = error
    ? errorMessages[error] ?? errorMessages.operation_failed
    : rawParams.trashedSuccess
      ? "订单已移入回收站。"
      : rawParams.restoredSuccess
        ? "订单已恢复。"
        : "";
  const statusCards = [
    { key: "all", label: "全部正常订单", count: activeCount },
    ...adminOrderStatuses.map((status) => ({ key: status, label: orderStatusLabels[status], count: statusCounts[status] })),
    { key: "deleted", label: "回收站", count: trashCount }
  ] as const;

  return (
    <AdminShell
      title="全部订单"
      description="查看和筛选客户订单，优先处理待付款、待审核和待履约订单。"
      callbackUrl="/admin/orders"
    >
      <AdminToast
        type={error ? "error" : "success"}
        message={toastMessage}
        clearQueryParams={["error", "trashedSuccess", "restoredSuccess"]}
      />
      <div className="space-y-6">
        <section className="space-y-3" aria-labelledby="order-status-heading">
          <div>
            <h2 id="order-status-heading" className="font-semibold">订单状态</h2>
            <p className="text-sm text-muted-foreground">找到需要处理的订单，并安全进入详情完成支付、物流和履约管理。</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
            {statusCards.map((item) => {
              const isTrash = item.key === "deleted";
              const isActive = isTrash
                ? filters.deleted === "deleted"
                : filters.deleted === "active" && filters.status === item.key;
              const disabled = item.count === 0 && !isActive;
              const nextFilters = isTrash
                ? { ...filters, deleted: "deleted" as const, status: "all" as const, page: 1 }
                : toggleAdminOrderStatus(filters, item.key);
              const content = (
                <span className={`flex min-h-20 flex-col justify-between rounded-xl border p-3 text-left transition ${isActive ? "border-primary bg-primary/5" : "bg-card"} ${disabled ? "cursor-not-allowed opacity-50" : "hover:border-primary/50 hover:bg-muted/30"}`}>
                  <span className="text-sm text-muted-foreground">{item.label}</span>
                  <strong className="text-2xl">{item.count}</strong>
                </span>
              );
              return disabled ? <div key={item.key}>{content}</div> : (
                <Link key={item.key} href={buildAdminOrdersResultsHref(nextFilters)} aria-current={isActive ? "page" : undefined}>{content}</Link>
              );
            })}
          </div>
        </section>

        <section className="space-y-3" aria-labelledby="order-reminders-heading">
          <h2 id="order-reminders-heading" className="font-semibold">业务提醒</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              {
                key: "unpaid",
                label: "未支付",
                description: "优先确认客户是否仍需付款协助。",
                count: unpaidCount,
                active: filters.deleted === "active" && filters.paymentStatus === "unpaid",
                href: buildAdminOrdersResultsHref(toggleAdminOrderPaymentStatus(filters, "unpaid"))
              },
              {
                key: "submitted",
                label: "付款待审核",
                description: "仅统计支付宝、微信扫码付款凭证。",
                count: paymentReviewCount,
                active: filters.deleted === "active" && filters.paymentReview === "submitted",
                href: buildAdminOrdersResultsHref(toggleAdminOrderPaymentReview(filters, "submitted"))
              }
            ].map((item) => {
              const disabled = item.count === 0 && !item.active;
              const content = (
                <span className={`flex items-center justify-between gap-4 rounded-xl border p-4 text-left transition ${item.active ? "border-amber-500 bg-amber-50/60" : "bg-card"} ${disabled ? "cursor-not-allowed opacity-50" : "hover:border-amber-400"}`}>
                  <span><strong className="block">{item.label}</strong><span className="text-sm text-muted-foreground">{item.description}</span></span>
                  <strong className="text-2xl">{item.count}</strong>
                </span>
              );
              return disabled ? <div key={item.key}>{content}</div> : <Link key={item.key} href={item.href}>{content}</Link>;
            })}
          </div>
        </section>

        <details className="rounded-xl border bg-card" open={hasAdvanced}>
          <summary className="cursor-pointer list-none p-4 marker:hidden">
            <span className="font-semibold">高级筛选</span>
            <span className="mt-1 block text-sm text-muted-foreground">
              {advancedCount ? `已启用 ${advancedCount} 项条件` : "按支付、付款审核和下单时间筛选订单。"}
            </span>
          </summary>
          <form action="/admin/orders#orders-results" className="grid gap-4 border-t p-4 md:grid-cols-2 xl:grid-cols-4">
            <input type="hidden" name="status" value={filters.status === "all" ? "" : filters.status} />
            <input type="hidden" name="deleted" value={filters.deleted === "active" ? "" : filters.deleted} />
            <label className="space-y-2 text-sm md:col-span-2">
              <span className="font-medium">搜索</span>
              <input name="q" defaultValue={filters.q} maxLength={100} placeholder="订单号、客户、电话、优惠码、物流单号或支付流水" className="h-10 w-full rounded-md border bg-background px-3" />
            </label>
            <label className="space-y-2 text-sm"><span className="font-medium">支付状态</span><select name="paymentStatus" defaultValue={filters.paymentStatus} className="h-10 w-full rounded-md border bg-background px-3"><option value="all">全部</option><option value="unpaid">未支付</option><option value="paid">已支付</option><option value="refunded">已退款</option></select></label>
            <label className="space-y-2 text-sm"><span className="font-medium">支付方式</span><select name="paymentProvider" defaultValue={filters.paymentProvider} className="h-10 w-full rounded-md border bg-background px-3"><option value="all">全部</option><option value="stripe">Stripe</option><option value="paypal">PayPal</option><option value="alipay">支付宝</option><option value="wechat_pay">微信支付</option></select></label>
            <label className="space-y-2 text-sm"><span className="font-medium">付款审核</span><select name="paymentReview" defaultValue={filters.paymentReview} className="h-10 w-full rounded-md border bg-background px-3"><option value="all">全部</option><option value="not_applicable">不适用</option><option value="none">未提交</option><option value="submitted">待审核</option><option value="approved">已通过</option><option value="rejected">已拒绝</option></select></label>
            <label className="space-y-2 text-sm"><span className="font-medium">开始日期</span><input name="dateFrom" type="date" defaultValue={filters.dateFrom} className="h-10 w-full rounded-md border bg-background px-3" /></label>
            <label className="space-y-2 text-sm"><span className="font-medium">结束日期</span><input name="dateTo" type="date" defaultValue={filters.dateTo} className="h-10 w-full rounded-md border bg-background px-3" /></label>
            <label className="space-y-2 text-sm"><span className="font-medium">排序方式</span><select name="sort" defaultValue={filters.sort} className="h-10 w-full rounded-md border bg-background px-3"><option value="newest">最新下单</option><option value="oldest">最早下单</option><option value="recently_updated">最近更新</option></select></label>
            <label className="space-y-2 text-sm"><span className="font-medium">每页数量</span><select name="pageSize" defaultValue={String(filters.pageSize)} className="h-10 w-full rounded-md border bg-background px-3"><option value="20">20 条</option><option value="50">50 条</option></select></label>
            <div className="flex flex-wrap items-end gap-2 md:col-span-2 xl:col-span-4"><Button type="submit">应用筛选</Button><Button asChild variant="outline"><Link href={buildAdminOrdersResultsHref({ status: filters.status, deleted: filters.deleted })}>清除高级筛选</Link></Button></div>
          </form>
        </details>

        <section id="orders-results" className="scroll-mt-28 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div><h2 className="font-semibold">当前匹配 {totalMatching} 条订单</h2><p className="text-sm text-muted-foreground">当前条件：{activeFilterSummary(filters)}</p></div>
            <p className="text-sm text-muted-foreground">第 {page} / {totalPages} 页</p>
          </div>

          <div className="hidden overflow-x-auto rounded-xl border lg:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/50"><tr><th className="px-3 py-2 font-medium">订单</th><th className="px-3 py-2 font-medium">客户</th><th className="px-3 py-2 font-medium">商品</th><th className="px-3 py-2 font-medium">金额</th><th className="px-3 py-2 font-medium">支付</th><th className="px-3 py-2 font-medium">订单状态</th><th className="px-3 py-2 font-medium">操作</th></tr></thead>
              <tbody>
                {orders.length ? orders.map((order) => {
                  const detailHref = `/admin/orders/${encodeURIComponent(order.id)}?returnTo=${encodeURIComponent(returnTo)}`;
                  const firstItem = order.items[0];
                  return (
                    <tr key={order.id} className="border-t align-top">
                      <td className="px-3 py-3"><Link href={detailHref} className="font-medium hover:underline">{order.orderNumber}</Link><p className="mt-1 text-xs text-muted-foreground">{formatOrderDate(order.createdAt, "zh")}</p></td>
                      <td className="max-w-56 px-3 py-3"><p className="font-medium">{order.name}</p><a href={`mailto:${order.email}`} className="block break-all text-xs text-muted-foreground hover:underline">{order.email}</a>{order.phone ? <p className="mt-1 break-all text-xs text-muted-foreground">{order.phone}</p> : null}</td>
                      <td className="max-w-52 px-3 py-3"><p className="line-clamp-2 font-medium">{firstItem?.productName ?? "暂无商品"}</p><p className="mt-1 text-xs text-muted-foreground">{order._count.items === 1 ? "1 项" : `共 ${order._count.items} 项`} · {productTypeLabel(firstItem?.productType)}</p></td>
                      <td className="whitespace-nowrap px-3 py-3"><p className="font-medium">{formatOrderAmount(order.totalAmount, order.currency, "zh")}</p>{order.couponCode && Number(order.discountAmount) > 0 ? <p className="mt-1 text-xs text-green-700">{order.couponCode} · 优惠 {formatOrderAmount(order.discountAmount, order.currency, "zh")}</p> : null}</td>
                      <td className="px-3 py-3"><span className={`inline-flex rounded-full px-2 py-1 text-xs ${paymentStatusClass(order.paymentStatus)}`}>{paymentStatusLabels[order.paymentStatus as keyof typeof paymentStatusLabels] ?? order.paymentStatus}</span><p className="mt-2 text-xs text-muted-foreground">{paymentProviderLabel(order.paymentProvider)}</p>{isManualQrPaymentOrder(order) ? <span className={`mt-2 inline-flex rounded-full px-2 py-1 text-xs ${paymentReviewStatusClass(order)}`}>付款凭证{paymentReviewStatusLabel(order)}</span> : <p className="mt-2 text-xs text-muted-foreground">付款审核：不适用</p>}</td>
                      <td className="px-3 py-3"><span className={`inline-flex rounded-full px-2 py-1 text-xs ${orderStatusClass(order.status)}`}>{orderStatusLabels[order.status as keyof typeof orderStatusLabels] ?? order.status}</span>{order.deletedAt ? <p className="mt-2 text-xs text-red-700">移入时间：{formatOrderDate(order.deletedAt, "zh")}</p> : null}</td>
                      <td className="px-3 py-3"><div className="flex flex-wrap gap-2"><Button asChild size="sm" variant="outline"><Link href={detailHref}>查看详情</Link></Button>{order.deletedAt ? <RestoreOrderButton orderId={order.id} returnTo={returnTo} compact /> : null}</div></td>
                    </tr>
                  );
                }) : <tr><td colSpan={7} className="px-3 py-10 text-center text-muted-foreground">暂无符合条件的订单</td></tr>}
              </tbody>
            </table>
          </div>

          <div className="space-y-3 lg:hidden">
            {orders.length ? orders.map((order) => {
              const detailHref = `/admin/orders/${encodeURIComponent(order.id)}?returnTo=${encodeURIComponent(returnTo)}`;
              const firstItem = order.items[0];
              return (
                <article key={order.id} className="min-w-0 rounded-xl border bg-card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><Link href={detailHref} className="break-all font-semibold hover:underline">{order.orderNumber}</Link><p className="mt-1 text-xs text-muted-foreground">{formatOrderDate(order.createdAt, "zh")}</p></div><span className={`rounded-full px-2 py-1 text-xs ${orderStatusClass(order.status)}`}>{orderStatusLabels[order.status as keyof typeof orderStatusLabels] ?? order.status}</span></div>
                  <div className="mt-4 min-w-0 text-sm"><p className="font-medium">{order.name}</p><a href={`mailto:${order.email}`} className="break-all text-muted-foreground hover:underline">{order.email}</a>{order.phone ? <p className="break-all text-muted-foreground">{order.phone}</p> : null}</div>
                  <div className="mt-4 text-sm"><p className="font-medium">{firstItem?.productName ?? "暂无商品"}</p><p className="text-muted-foreground">{order._count.items === 1 ? "1 项" : `共 ${order._count.items} 项`} · {productTypeLabel(firstItem?.productType)}</p></div>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2"><strong className="whitespace-nowrap">{formatOrderAmount(order.totalAmount, order.currency, "zh")}</strong><div className="flex flex-wrap items-center gap-2"><span className={`rounded-full px-2 py-1 text-xs ${paymentStatusClass(order.paymentStatus)}`}>{paymentStatusLabels[order.paymentStatus as keyof typeof paymentStatusLabels] ?? order.paymentStatus}</span><span className="text-xs text-muted-foreground">{paymentProviderLabel(order.paymentProvider)}</span></div></div>
                  {isManualQrPaymentOrder(order) ? <p className="mt-2 text-xs text-muted-foreground">付款审核：{paymentReviewStatusLabel(order)}</p> : null}
                  {order.deletedAt ? <p className="mt-3 text-xs text-red-700">已移入回收站：{formatOrderDate(order.deletedAt, "zh")}</p> : null}
                  <div className="mt-4 flex flex-wrap gap-2"><Button asChild size="sm" variant="outline"><Link href={detailHref}>查看详情</Link></Button>{order.deletedAt ? <RestoreOrderButton orderId={order.id} returnTo={returnTo} compact /> : null}</div>
                </article>
              );
            }) : <p className="rounded-xl border p-8 text-center text-sm text-muted-foreground">暂无符合条件的订单</p>}
          </div>

          <nav className="flex flex-wrap items-center justify-center gap-2" aria-label="订单分页">
            {page > 1 ? <Button asChild size="sm" variant="outline"><Link href={buildAdminOrdersResultsHref({ ...effectiveFilters, page: page - 1 })}>上一页</Link></Button> : <Button size="sm" variant="outline" disabled>上一页</Button>}
            {pageWindow(page, totalPages).map((pageNumber) => <Button key={pageNumber} asChild size="sm" variant={pageNumber === page ? "default" : "outline"}><Link href={buildAdminOrdersResultsHref({ ...effectiveFilters, page: pageNumber })} aria-current={pageNumber === page ? "page" : undefined}>{pageNumber}</Link></Button>)}
            {page < totalPages ? <Button asChild size="sm" variant="outline"><Link href={buildAdminOrdersResultsHref({ ...effectiveFilters, page: page + 1 })}>下一页</Link></Button> : <Button size="sm" variant="outline" disabled>下一页</Button>}
          </nav>
        </section>
      </div>
    </AdminShell>
  );
}
