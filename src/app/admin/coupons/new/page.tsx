import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { AdminToast } from "@/components/admin/admin-toast";
import { CouponForm } from "@/components/admin/coupon-form";
import { Button } from "@/components/ui/button";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { getCurrencySettings } from "@/lib/settings/currency-settings";

function errorMessage(error?: string) {
  if (error === "duplicate") return "优惠码已存在。";
  if (error === "invalid_code") return "优惠码只能包含大写字母、数字、短横线和下划线，长度为 3–32 个字符。";
  if (error === "invalid_percentage") return "百分比折扣必须大于 0 且不超过 100。";
  if (error === "invalid_dates") return "结束时间必须晚于开始时间。";
  if (error === "invalid_usage_limit") return "总使用上限必须是大于或等于 1 的整数。";
  if (error === "invalid_per_user_limit") return "每客户使用上限必须是大于或等于 1 的整数。";
  if (error) return "保存失败，请检查输入后重试。";
  return "";
}

export default async function NewCouponPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requireSuperAdmin("/admin/coupons/new");
  const { error } = await searchParams;
  const currencySettings = await getCurrencySettings();

  return (
    <AdminShell
      title="新增优惠码"
      description="建立固定金额或百分比折扣，并设置可靠的使用限制。"
      callbackUrl="/admin/coupons/new"
    >
      <AdminToast type="error" message={errorMessage(error)} />
      <div className="mb-4">
        <Button asChild variant="outline">
          <Link href="/admin/coupons">返回优惠码列表</Link>
        </Button>
      </div>
      <CouponForm mode="create" enabledCurrencies={currencySettings.enabledCurrencies} />
    </AdminShell>
  );
}
