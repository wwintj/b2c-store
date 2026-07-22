import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { AdminToast } from "@/components/admin/admin-toast";
import { CouponDeleteButton, CouponForm } from "@/components/admin/coupon-form";
import { Button } from "@/components/ui/button";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { formatOrderAmount, formatOrderDate } from "@/lib/order-format";
import { prisma } from "@/lib/prisma";
import { getCouponAdminStatus, type CouponAdminStatus } from "@/lib/coupons/coupon-service";
import { getCurrencySettings } from "@/lib/settings/currency-settings";
import { orderStatusLabels, paymentStatusLabels } from "@/lib/admin/order-status";

function message(saved?: string, error?: string) {
  const errors: Record<string, string> = {
    duplicate: "优惠码已存在。",
    invalid_code: "优惠码只能包含大写字母、数字、短横线和下划线，长度为 3–32 个字符。",
    invalid_percentage: "百分比折扣必须大于 0 且不超过 100。",
    invalid_dates: "结束时间必须晚于开始时间。",
    invalid_usage_limit: "总使用上限必须是大于或等于 1 的整数。",
    invalid_per_user_limit: "每客户使用上限必须是大于或等于 1 的整数。",
    usage_limit_below_current: "总使用上限不能低于当前已预留与已核销数量之和。",
    per_user_limit_below_current: "每客户上限不能低于现有客户的最高使用数量。",
    coupon_has_history: "此优惠码已有核销记录，不能修改优惠码、折扣类型或币种。",
    not_found: "优惠码不存在。"
  };
  if (error) return errors[error] ?? "保存失败，请检查输入后重试。";
  if (saved) return "优惠码已保存。";
  return "";
}

const statusLabels: Record<CouponAdminStatus, string> = {
  active: "生效中",
  scheduled: "待开始",
  exhausted: "已用完",
  expired: "已过期",
  disabled: "已停用"
};

const releaseReasonLabels: Record<string, string> = {
  cancelled: "订单取消",
  deleted: "订单删除",
  expired: "预留过期",
  admin: "管理员释放",
  payment_rejected: "付款凭证拒绝"
};

export default async function EditCouponPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const [{ id }, { saved, error }] = await Promise.all([params, searchParams]);
  await requireSuperAdmin(`/admin/coupons/${id}`);

  const [coupon, currencySettings, releasedCount] = await Promise.all([prisma.coupon.findUnique({
    where: { id },
    include: {
      _count: {
        select: { redemptions: true }
      },
      redemptions: {
        take: 20,
        orderBy: { createdAt: "desc" },
        include: {
          order: {
            select: { id: true, orderNumber: true, status: true, paymentStatus: true }
          }
        }
      }
    }
  }), getCurrencySettings(), prisma.couponRedemption.count({ where: { couponId: id, status: "released" } })]);

  if (!coupon) {
    notFound();
  }

  return (
    <AdminShell
      title={`编辑优惠码：${coupon.code}`}
      description="更新优惠码规则，并核对预留、核销和释放记录。"
      callbackUrl={`/admin/coupons/${id}`}
    >
      <AdminToast type={error ? "error" : "success"} message={message(saved, error)} />
      <div className="mb-4 flex flex-wrap gap-2">
        <Button asChild variant="outline">
          <Link href="/admin/coupons">返回优惠码列表</Link>
        </Button>
        <CouponDeleteButton id={coupon.id} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
        <CouponForm
          mode="edit"
          coupon={{
            id: coupon.id,
            code: coupon.code,
            type: coupon.type,
            value: coupon.value.toString(),
            currency: coupon.currency,
            minOrderAmount: coupon.minOrderAmount?.toString() ?? "",
            maxDiscountAmount: coupon.maxDiscountAmount?.toString() ?? "",
            usageLimit: coupon.usageLimit?.toString() ?? "",
            perUserLimit: coupon.perUserLimit?.toString() ?? "",
            startsAt: coupon.startsAt?.toISOString() ?? "",
            endsAt: coupon.endsAt?.toISOString() ?? "",
            isActive: coupon.isActive,
            adminNote: coupon.adminNote ?? "",
            hasConsumedHistory: coupon.usageCount > 0
          }}
          enabledCurrencies={Array.from(new Set([...currencySettings.enabledCurrencies, coupon.currency]))}
        />

        <aside className="space-y-4 rounded-md border bg-card p-5 text-sm">
          <h2 className="text-base font-semibold">使用概况</h2>
          <p><span className="font-medium">当前状态：</span>{statusLabels[getCouponAdminStatus(coupon)]}</p>
          <p><span className="font-medium">已预留：</span>{coupon.reservedCount}</p>
          <p>
            <span className="font-medium">已核销：</span>
            {coupon.usageCount}
          </p>
          <p>
            <span className="font-medium">已释放：</span>
            {releasedCount}
          </p>
          <p><span className="font-medium">兑换记录：</span>{coupon._count.redemptions}</p>
          <p><span className="font-medium">总使用上限：</span>{coupon.usageLimit ?? "不限"}</p>
          <p><span className="font-medium">剩余可用：</span>{coupon.usageLimit === null ? "不限" : Math.max(0, coupon.usageLimit - coupon.usageCount - coupon.reservedCount)}</p>
          <p><span className="font-medium">每客户上限：</span>{coupon.perUserLimit ?? "不限"}</p>
          <p>
            <span className="font-medium">折扣：</span>
            {coupon.type === "percentage"
              ? `${coupon.value.toString()}%`
              : formatOrderAmount(coupon.value, coupon.currency, "zh")}
          </p>
          <p>
            <span className="font-medium">开始时间：</span>
            {coupon.startsAt ? formatOrderDate(coupon.startsAt, "zh") : "立即"}
          </p>
          <p>
            <span className="font-medium">结束时间：</span>
            {coupon.endsAt ? formatOrderDate(coupon.endsAt, "zh") : "不限期"}
          </p>
          <p>
            <span className="font-medium">创建时间：</span>
            {formatOrderDate(coupon.createdAt, "zh")}
          </p>
          <p>
            <span className="font-medium">更新时间：</span>
            {formatOrderDate(coupon.updatedAt, "zh")}
          </p>
        </aside>
      </div>

      <section className="mt-5 overflow-hidden rounded-md border bg-card">
        <div className="border-b px-5 py-4">
          <h2 className="font-semibold">最近使用记录</h2>
          <p className="text-sm text-muted-foreground">最多显示最近 20 条预留、核销或释放记录。</p>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-[1180px] w-full text-left text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="px-3 py-2">订单号</th><th className="px-3 py-2">客户邮箱</th>
                <th className="px-3 py-2">订单 / 支付</th><th className="px-3 py-2">优惠金额</th>
                <th className="px-3 py-2">兑换状态</th><th className="px-3 py-2">预留时间</th>
                <th className="px-3 py-2">核销 / 释放时间</th><th className="px-3 py-2">释放原因</th>
              </tr>
            </thead>
            <tbody>
              {coupon.redemptions.length ? coupon.redemptions.map((redemption) => (
                <tr key={redemption.id} className="border-t">
                  <td className="px-3 py-3"><Link className="font-medium text-primary hover:underline" href={`/admin/orders/${redemption.order.id}`}>{redemption.order.orderNumber}</Link></td>
                  <td className="max-w-52 truncate px-3 py-3" title={redemption.email ?? undefined}>{redemption.email ?? "-"}</td>
                  <td className="px-3 py-3">{orderStatusLabels[redemption.order.status as keyof typeof orderStatusLabels] ?? redemption.order.status} / {paymentStatusLabels[redemption.order.paymentStatus as keyof typeof paymentStatusLabels] ?? redemption.order.paymentStatus}</td>
                  <td className="px-3 py-3">{formatOrderAmount(redemption.amount, coupon.currency, "zh")}</td>
                  <td className="px-3 py-3">{redemption.status === "reserved" ? "已预留" : redemption.status === "consumed" ? "已核销" : "已释放"}</td>
                  <td className="px-3 py-3">{formatOrderDate(redemption.reservedAt, "zh")}</td>
                  <td className="px-3 py-3">{redemption.consumedAt ? formatOrderDate(redemption.consumedAt, "zh") : redemption.releasedAt ? formatOrderDate(redemption.releasedAt, "zh") : "-"}</td>
                  <td className="px-3 py-3">{redemption.releaseReason ? releaseReasonLabels[redemption.releaseReason] ?? redemption.releaseReason : "-"}</td>
                </tr>
              )) : <tr><td colSpan={8} className="px-3 py-8 text-center text-muted-foreground">暂无使用记录</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </AdminShell>
  );
}
