import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { AdminToast } from "@/components/admin/admin-toast";
import { CouponDeleteButton, CouponForm } from "@/components/admin/coupon-form";
import { Button } from "@/components/ui/button";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { formatOrderAmount, formatOrderDate } from "@/lib/order-format";
import { prisma } from "@/lib/prisma";

function message(saved?: string, error?: string) {
  if (error === "duplicate") return "優惠碼已存在。";
  if (error === "invalid_percentage") return "百分比折扣必須大於 0 且不超過 100。";
  if (error === "invalid_dates") return "結束時間不能早於開始時間。";
  if (error) return `保存失敗：${error}`;
  if (saved) return "優惠碼已保存。";
  return "";
}

export default async function EditCouponPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const [{ id }, { saved, error }] = await Promise.all([params, searchParams]);
  await requireSuperAdmin(`/admin/coupons/${id}`);

  const coupon = await prisma.coupon.findUnique({
    where: { id },
    include: {
      _count: {
        select: { redemptions: true }
      }
    }
  });

  if (!coupon) {
    notFound();
  }

  return (
    <AdminShell
      title={`編輯優惠碼：${coupon.code}`}
      description="更新優惠碼規則、有效期、使用限制和啟用狀態。"
      callbackUrl={`/admin/coupons/${id}`}
    >
      <AdminToast type={error ? "error" : "success"} message={message(saved, error)} />
      <div className="mb-4 flex flex-wrap gap-2">
        <Button asChild variant="outline">
          <Link href="/admin/coupons">返回優惠碼列表</Link>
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
            adminNote: coupon.adminNote ?? ""
          }}
        />

        <aside className="space-y-4 rounded-md border bg-card p-5 text-sm">
          <h2 className="text-base font-semibold">使用概況</h2>
          <p>
            <span className="font-medium">目前使用次數：</span>
            {coupon.usageCount}
          </p>
          <p>
            <span className="font-medium">兌換記錄：</span>
            {coupon._count.redemptions}
          </p>
          <p>
            <span className="font-medium">折扣：</span>
            {coupon.type === "percentage"
              ? `${coupon.value.toString()}%`
              : formatOrderAmount(coupon.value, coupon.currency, "zh")}
          </p>
          <p>
            <span className="font-medium">建立時間：</span>
            {formatOrderDate(coupon.createdAt, "zh")}
          </p>
          <p>
            <span className="font-medium">更新時間：</span>
            {formatOrderDate(coupon.updatedAt, "zh")}
          </p>
        </aside>
      </div>
    </AdminShell>
  );
}
