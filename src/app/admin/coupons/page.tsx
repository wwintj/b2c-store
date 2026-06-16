import Link from "next/link";
import { unstable_noStore as noStore } from "next/cache";
import type { Prisma } from "@prisma/client";
import { AdminShell } from "@/components/admin-shell";
import { AdminToast } from "@/components/admin/admin-toast";
import { CouponDeactivateButton, CouponDeleteButton } from "@/components/admin/coupon-form";
import { Button } from "@/components/ui/button";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { formatOrderAmount, formatOrderDate } from "@/lib/order-format";
import { prisma } from "@/lib/prisma";

function couponTypeLabel(type: string) {
  return type === "percentage" ? "百分比" : "固定金額";
}

function couponStatus(coupon: {
  isActive: boolean;
  startsAt: Date | null;
  endsAt: Date | null;
}) {
  const now = new Date();
  if (!coupon.isActive) return { label: "停用", className: "bg-muted text-muted-foreground" };
  if (coupon.startsAt && coupon.startsAt > now) return { label: "未開始", className: "bg-blue-50 text-blue-700" };
  if (coupon.endsAt && coupon.endsAt < now) return { label: "已過期", className: "bg-amber-50 text-amber-700" };
  return { label: "啟用", className: "bg-green-50 text-green-700" };
}

function buildHref(params: { q?: string; status?: string }) {
  const query = new URLSearchParams();
  if (params.q) query.set("q", params.q);
  if (params.status && params.status !== "all") query.set("status", params.status);
  const value = query.toString();
  return `/admin/coupons${value ? `?${value}` : ""}`;
}

function toastMessage(saved?: string, error?: string) {
  if (error === "duplicate") return "優惠碼已存在。";
  if (error) return `操作失敗：${error}`;
  if (saved === "deactivated") return "優惠碼已停用。";
  if (saved === "deactivated_used") return "優惠碼已有使用記錄，已改為停用。";
  if (saved === "deleted") return "優惠碼已刪除。";
  return "";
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
  const where: Prisma.CouponWhereInput = {};

  if (keyword) {
    where.code = { contains: keyword };
  }

  if (status === "active") {
    where.isActive = true;
    where.AND = [
      { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
      { OR: [{ endsAt: null }, { endsAt: { gte: now } }] }
    ];
  } else if (status === "inactive") {
    where.isActive = false;
  } else if (status === "expired") {
    where.endsAt = { lt: now };
  } else if (status === "scheduled") {
    where.startsAt = { gt: now };
  }

  const coupons = await prisma.coupon.findMany({
    where,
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
      perUserLimit: true,
      startsAt: true,
      endsAt: true,
      isActive: true
    },
    take: 200
  });

  return (
    <AdminShell
      title="優惠碼管理"
      description="新增、編輯、停用優惠碼，並管理折扣規則與使用上限。"
      callbackUrl="/admin/coupons"
    >
      <AdminToast type={error ? "error" : "success"} message={toastMessage(saved, error)} />

      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <form action="/admin/coupons" className="flex flex-wrap gap-2">
            <input
              name="q"
              defaultValue={keyword}
              placeholder="搜尋優惠碼"
              className="h-10 rounded-md border bg-background px-3 text-sm"
            />
            <select
              name="status"
              defaultValue={status}
              className="h-10 rounded-md border bg-background px-3 text-sm"
            >
              <option value="all">全部狀態</option>
              <option value="active">啟用</option>
              <option value="inactive">停用</option>
              <option value="expired">已過期</option>
              <option value="scheduled">未開始</option>
            </select>
            <Button type="submit">篩選</Button>
            <Button asChild variant="outline">
              <Link href="/admin/coupons">清除</Link>
            </Button>
          </form>
          <Button asChild>
            <Link href="/admin/coupons/new">新增優惠碼</Link>
          </Button>
        </div>

        <div className="flex flex-wrap gap-2 text-sm">
          {[
            { value: "all", label: "全部" },
            { value: "active", label: "啟用" },
            { value: "inactive", label: "停用" },
            { value: "expired", label: "已過期" },
            { value: "scheduled", label: "未開始" }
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
          <table className="min-w-[1100px] w-full text-left text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="px-3 py-2 font-medium">優惠碼</th>
                <th className="px-3 py-2 font-medium">類型</th>
                <th className="px-3 py-2 font-medium">折扣值</th>
                <th className="px-3 py-2 font-medium">最低訂單金額</th>
                <th className="px-3 py-2 font-medium">使用次數 / 上限</th>
                <th className="px-3 py-2 font-medium">每用戶上限</th>
                <th className="px-3 py-2 font-medium">狀態</th>
                <th className="px-3 py-2 font-medium">開始時間</th>
                <th className="px-3 py-2 font-medium">結束時間</th>
                <th className="px-3 py-2 font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {coupons.length ? (
                coupons.map((coupon) => {
                  const statusInfo = couponStatus(coupon);
                  return (
                    <tr key={coupon.id} className="border-t">
                      <td className="px-3 py-3 font-semibold">{coupon.code}</td>
                      <td className="px-3 py-3">{couponTypeLabel(coupon.type)}</td>
                      <td className="px-3 py-3">
                        {coupon.type === "percentage"
                          ? `${coupon.value.toString()}%`
                          : formatOrderAmount(coupon.value, coupon.currency, "zh")}
                      </td>
                      <td className="px-3 py-3">
                        {coupon.minOrderAmount
                          ? formatOrderAmount(coupon.minOrderAmount, coupon.currency, "zh")
                          : "-"}
                      </td>
                      <td className="px-3 py-3">
                        {coupon.usageCount} / {coupon.usageLimit ?? "不限"}
                      </td>
                      <td className="px-3 py-3">{coupon.perUserLimit ?? "不限"}</td>
                      <td className="px-3 py-3">
                        <span className={`rounded-full px-2 py-1 text-xs ${statusInfo.className}`}>
                          {statusInfo.label}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        {coupon.startsAt ? formatOrderDate(coupon.startsAt, "zh") : "-"}
                      </td>
                      <td className="px-3 py-3">
                        {coupon.endsAt ? formatOrderDate(coupon.endsAt, "zh") : "-"}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap gap-2">
                          <Button asChild size="sm" variant="outline">
                            <Link href={`/admin/coupons/${coupon.id}`}>編輯</Link>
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
                    暫無優惠碼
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
