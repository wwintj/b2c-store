import Link from "next/link";
import { unstable_noStore as noStore } from "next/cache";
import { AdminShell } from "@/components/admin-shell";
import { AdminToast } from "@/components/admin/admin-toast";
import { CouponDeactivateButton, CouponDeleteButton } from "@/components/admin/coupon-form";
import { Button } from "@/components/ui/button";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { formatOrderAmount, formatOrderDate } from "@/lib/order-format";
import { prisma } from "@/lib/prisma";
import { getCouponAdminStatus, type CouponAdminStatus } from "@/lib/coupons/coupon-service";

function couponTypeLabel(type: string) {
  return type === "percentage" ? "百分比" : "固定金额";
}

const statusPresentation: Record<CouponAdminStatus, { label: string; className: string }> = {
  active: { label: "生效中", className: "bg-green-50 text-green-700" },
  scheduled: { label: "待开始", className: "bg-blue-50 text-blue-700" },
  exhausted: { label: "已用完", className: "bg-red-50 text-red-700" },
  expired: { label: "已过期", className: "bg-amber-50 text-amber-700" },
  disabled: { label: "已停用", className: "bg-muted text-muted-foreground" }
};

function toastMessage(saved?: string, error?: string) {
  if (error === "duplicate") return "优惠码已存在。";
  if (error) return "操作失败，请检查输入后重试。";
  if (saved === "deactivated") return "优惠码已停用。";
  if (saved === "deactivated_used") return "优惠码已有使用记录，已改为停用。";
  if (saved === "deleted") return "优惠码已删除。";
  return "";
}

function buildHref(params: { q?: string; status?: string }) {
  const query = new URLSearchParams();
  if (params.q) query.set("q", params.q);
  if (params.status && params.status !== "all") query.set("status", params.status);
  const value = query.toString();
  return `/admin/coupons${value ? `?${value}` : ""}`;
}

export default async function AdminCouponsPage({
  searchParams
}: {
  searchParams: Promise<{ q?: string; status?: string; saved?: string; error?: string }>;
}) {
  noStore();
  await requireSuperAdmin("/admin/coupons");

  const { q = "", status = "all", saved, error } = await searchParams;
  const keyword = q.trim();
  const now = new Date();
  const allCoupons = await prisma.coupon.findMany({
    where: keyword ? { code: { contains: keyword } } : undefined,
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      code: true,
      type: true,
      value: true,
      currency: true,
      minOrderAmount: true,
      usageLimit: true,
      usageCount: true,
      reservedCount: true,
      perUserLimit: true,
      startsAt: true,
      endsAt: true,
      isActive: true,
      updatedAt: true
    },
    take: 500
  });
  const couponsWithStatus = allCoupons.map((coupon) => ({
    ...coupon,
    adminStatus: getCouponAdminStatus(coupon, now)
  }));
  const coupons = status === "all"
    ? couponsWithStatus
    : couponsWithStatus.filter((coupon) => coupon.adminStatus === status);
  const counts = couponsWithStatus.reduce<Record<CouponAdminStatus, number>>(
    (result, coupon) => ({ ...result, [coupon.adminStatus]: result[coupon.adminStatus] + 1 }),
    { active: 0, scheduled: 0, exhausted: 0, expired: 0, disabled: 0 }
  );
  const totalReserved = couponsWithStatus.reduce((sum, coupon) => sum + coupon.reservedCount, 0);
  const totalConsumed = couponsWithStatus.reduce((sum, coupon) => sum + coupon.usageCount, 0);

  return (
    <AdminShell
      title="优惠码管理"
      description="管理优惠码生命周期、使用限制与预留名额。"
      callbackUrl="/admin/coupons"
    >
      <AdminToast type={error ? "error" : "success"} message={toastMessage(saved, error)} />

      <div className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
          {[
            ["生效中", counts.active], ["待开始", counts.scheduled], ["已用完", counts.exhausted],
            ["已过期", counts.expired], ["已停用", counts.disabled], ["当前预留", totalReserved],
            ["已核销", totalConsumed]
          ].map(([label, value]) => (
            <div key={label} className="rounded-md border bg-card p-3">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="mt-1 text-2xl font-semibold">{value}</p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <form action="/admin/coupons" className="flex flex-wrap gap-2">
            <input
              name="q"
              defaultValue={keyword}
              placeholder="搜索优惠码"
              className="h-10 rounded-md border bg-background px-3 text-sm"
            />
            <select
              name="status"
              defaultValue={status}
              className="h-10 rounded-md border bg-background px-3 text-sm"
            >
              <option value="all">全部状态</option>
              <option value="active">生效中</option>
              <option value="scheduled">待开始</option>
              <option value="exhausted">已用完</option>
              <option value="expired">已过期</option>
              <option value="disabled">已停用</option>
            </select>
            <Button type="submit">筛选</Button>
            <Button asChild variant="outline">
              <Link href="/admin/coupons">清除</Link>
            </Button>
          </form>
          <Button asChild>
            <Link href="/admin/coupons/new">新增优惠码</Link>
          </Button>
        </div>

        <div className="flex flex-wrap gap-2 text-sm">
          {[
            { value: "all", label: "全部" },
            { value: "active", label: "生效中" },
            { value: "scheduled", label: "待开始" },
            { value: "exhausted", label: "已用完" },
            { value: "expired", label: "已过期" },
            { value: "disabled", label: "已停用" }
          ].map((item) => (
            <Button
              key={item.value}
              asChild
              size="sm"
              variant={status === item.value ? "default" : "outline"}
            >
              <Link href={buildHref({ q: keyword, status: item.value })}>{item.label}</Link>
            </Button>
          ))}
        </div>

        <div className="overflow-x-auto rounded-md border">
          <table className="min-w-[1280px] w-full text-left text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="px-3 py-2 font-medium">优惠码</th>
                <th className="px-3 py-2 font-medium">折扣规则</th>
                <th className="px-3 py-2 font-medium">状态</th>
                <th className="px-3 py-2 font-medium">已预留</th>
                <th className="px-3 py-2 font-medium">已核销</th>
                <th className="px-3 py-2 font-medium">使用上限</th>
                <th className="px-3 py-2 font-medium">每客户上限</th>
                <th className="px-3 py-2 font-medium">有效期</th>
                <th className="px-3 py-2 font-medium">更新时间</th>
                <th className="px-3 py-2 font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {coupons.length ? (
                coupons.map((coupon) => {
                  const statusInfo = statusPresentation[coupon.adminStatus];
                  const remaining = coupon.usageLimit === null
                    ? null
                    : Math.max(0, coupon.usageLimit - coupon.usageCount - coupon.reservedCount);
                  return (
                    <tr key={coupon.id} className="border-t">
                      <td className="px-3 py-3 font-semibold">{coupon.code}</td>
                      <td className="px-3 py-3">
                        <p>{couponTypeLabel(coupon.type)}</p>
                        <p className="text-muted-foreground">{coupon.type === "percentage"
                          ? `${coupon.value.toString()}%`
                          : formatOrderAmount(coupon.value, coupon.currency, "zh")}</p>
                      </td>
                      <td className="px-3 py-3">
                        <span className={`rounded-full px-2 py-1 text-xs ${statusInfo.className}`}>
                          {statusInfo.label}
                        </span>
                      </td>
                      <td className="px-3 py-3">{coupon.reservedCount}</td>
                      <td className="px-3 py-3">{coupon.usageCount}</td>
                      <td className="px-3 py-3">
                        <p>{coupon.usageLimit ?? "不限"}</p>
                        <p className="text-xs text-muted-foreground">剩余 {remaining ?? "不限"}</p>
                      </td>
                      <td className="px-3 py-3">{coupon.perUserLimit ?? "不限"}</td>
                      <td className="px-3 py-3">
                        <p>{coupon.startsAt ? formatOrderDate(coupon.startsAt, "zh") : "立即"}</p>
                        <p className="text-xs text-muted-foreground">至 {coupon.endsAt ? formatOrderDate(coupon.endsAt, "zh") : "不限期"}</p>
                      </td>
                      <td className="px-3 py-3">{formatOrderDate(coupon.updatedAt, "zh")}</td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap gap-2">
                          <Button asChild size="sm" variant="outline">
                            <Link href={`/admin/coupons/${coupon.id}`}>编辑</Link>
                          </Button>
                          {coupon.isActive ? <CouponDeactivateButton id={coupon.id} /> : null}
                          <CouponDeleteButton id={coupon.id} />
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={10} className="px-3 py-8 text-center text-muted-foreground">
                    暂无优惠码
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
