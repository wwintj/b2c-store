import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { AdminToast } from "@/components/admin/admin-toast";
import { CouponForm } from "@/components/admin/coupon-form";
import { Button } from "@/components/ui/button";
import { requireSuperAdmin } from "@/lib/auth/guards";

function errorMessage(error?: string) {
  if (error === "duplicate") return "優惠碼已存在。";
  if (error === "invalid_percentage") return "百分比折扣必須大於 0 且不超過 100。";
  if (error === "invalid_dates") return "結束時間不能早於開始時間。";
  if (error) return `保存失敗：${error}`;
  return "";
}

export default async function NewCouponPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requireSuperAdmin("/admin/coupons/new");
  const { error } = await searchParams;

  return (
    <AdminShell
      title="新增優惠碼"
      description="建立固定金額或百分比折扣，並設定使用限制。"
      callbackUrl="/admin/coupons/new"
    >
      <AdminToast type="error" message={errorMessage(error)} />
      <div className="mb-4">
        <Button asChild variant="outline">
          <Link href="/admin/coupons">返回優惠碼列表</Link>
        </Button>
      </div>
      <CouponForm mode="create" />
    </AdminShell>
  );
}
