"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { isCouponType } from "@/lib/coupons/coupon-service";
import {
  assertCouponDateRange,
  parseBrowserLocalDateTime,
  parseCouponLimit,
  validateCouponCode
} from "@/lib/coupons/coupon-admin-validation";
import { prisma } from "@/lib/prisma";
import { getCurrencySettings } from "@/lib/settings/currency-settings";

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function checkbox(value: FormDataEntryValue | null) {
  return value === "on" || value === "true";
}

function decimal(value: string) {
  if (!value) return null;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) {
    throw new Error("invalid_fields");
  }

  return new Prisma.Decimal(number.toFixed(2));
}

function couponsPath(params: Record<string, string>) {
  const query = new URLSearchParams(params).toString();
  return `/admin/coupons${query ? `?${query}` : ""}`;
}

function couponPath(id: string, params: Record<string, string>) {
  const query = new URLSearchParams(params).toString();
  return `/admin/coupons/${id}${query ? `?${query}` : ""}`;
}

async function readCouponForm(formData: FormData, additionalCurrencies: string[] = []) {
  const code = validateCouponCode(text(formData.get("code")));
  const type = text(formData.get("type"));
  const currency = (text(formData.get("currency")) || "USD").toUpperCase();
  const value = decimal(text(formData.get("value")));
  const minOrderAmount = decimal(text(formData.get("minOrderAmount")));
  const maxDiscountAmount = type === "percentage"
    ? decimal(text(formData.get("maxDiscountAmount")))
    : null;
  const usageLimit = parseCouponLimit(text(formData.get("usageLimit")), "invalid_usage_limit");
  const perUserLimit = parseCouponLimit(text(formData.get("perUserLimit")), "invalid_per_user_limit");
  const timezoneOffset = Number(text(formData.get("timezoneOffset")));
  const startsAt = parseBrowserLocalDateTime(text(formData.get("startsAt")), timezoneOffset);
  const endsAt = parseBrowserLocalDateTime(text(formData.get("endsAt")), timezoneOffset);
  const currencySettings = await getCurrencySettings();

  const allowedCurrencies = new Set<string>([...currencySettings.enabledCurrencies, ...additionalCurrencies]);
  if (!isCouponType(type) || !value || value.lte(0) || !allowedCurrencies.has(currency)) {
    throw new Error("invalid_fields");
  }

  if (type === "percentage" && (value.lte(0) || value.gt(100))) {
    throw new Error("invalid_percentage");
  }

  assertCouponDateRange(startsAt, endsAt);

  return {
    code,
    type,
    value,
    currency,
    minOrderAmount,
    maxDiscountAmount,
    usageLimit,
    perUserLimit,
    startsAt,
    endsAt,
    isActive: checkbox(formData.get("isActive")),
    adminNote: text(formData.get("adminNote")) || null
  };
}

const couponActionErrors = new Set([
  "duplicate",
  "invalid_code",
  "invalid_fields",
  "invalid_percentage",
  "invalid_dates",
  "invalid_usage_limit",
  "invalid_per_user_limit",
  "usage_limit_below_current",
  "per_user_limit_below_current",
  "coupon_has_history",
  "not_found",
  "failed"
]);

function actionErrorCode(error: unknown) {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return "duplicate";
  const message = error instanceof Error ? error.message : "failed";
  return couponActionErrors.has(message) ? message : "failed";
}

export async function createAdminCoupon(formData: FormData) {
  await requireSuperAdmin("/admin/coupons");
  let redirectTo = "";

  try {
    const data = await readCouponForm(formData);
    const coupon = await prisma.coupon.create({ data, select: { id: true, code: true } });
    await writeAuditLog({
      action: "create_coupon",
      entityType: "coupon",
      entityId: coupon.id,
      entityLabel: coupon.code,
      after: data
    });
    revalidatePath("/admin/coupons");
    redirectTo = couponPath(coupon.id, { saved: "1" });
  } catch (error) {
    redirect(`/admin/coupons/new?error=${encodeURIComponent(actionErrorCode(error))}`);
  }

  redirect(redirectTo);
}

export async function updateAdminCoupon(formData: FormData) {
  await requireSuperAdmin("/admin/coupons");
  const id = text(formData.get("id"));
  let redirectTo = "";

  if (!id) {
    redirect("/admin/coupons?error=missing_id");
  }

  try {
    const beforeCoupon = await prisma.coupon.findUnique({
      where: { id },
      include: {
        customerUsages: { select: { reservedCount: true, consumedCount: true } }
      }
    });
    if (!beforeCoupon) throw new Error("not_found");
    const data = await readCouponForm(formData, [beforeCoupon.currency]);
    const { customerUsages, ...beforeForAudit } = beforeCoupon;
    if (
      beforeCoupon.usageCount > 0
      && (data.code !== beforeCoupon.code || data.type !== beforeCoupon.type || data.currency !== beforeCoupon.currency)
    ) {
      throw new Error("coupon_has_history");
    }
    if (
      data.usageLimit !== null
      && data.usageLimit < beforeCoupon.usageCount + beforeCoupon.reservedCount
    ) {
      throw new Error("usage_limit_below_current");
    }
    const highestCustomerUsage = customerUsages.reduce(
      (highest, usage) => Math.max(highest, usage.reservedCount + usage.consumedCount),
      0
    );
    if (data.perUserLimit !== null && data.perUserLimit < highestCustomerUsage) {
      throw new Error("per_user_limit_below_current");
    }
    await prisma.coupon.update({
      where: { id },
      data
    });
    await writeAuditLog({
      action: "update_coupon",
      entityType: "coupon",
      entityId: id,
      entityLabel: data.code,
      before: beforeForAudit,
      after: data
    });
    revalidatePath("/admin/coupons");
    revalidatePath(`/admin/coupons/${id}`);
    redirectTo = couponPath(id, { saved: "1" });
  } catch (error) {
    redirect(couponPath(id, { error: actionErrorCode(error) }));
  }

  redirect(redirectTo);
}

export async function deactivateAdminCoupon(formData: FormData) {
  await requireSuperAdmin("/admin/coupons");
  const id = text(formData.get("id"));
  if (!id) redirect("/admin/coupons?error=missing_id");

  const coupon = await prisma.coupon.update({
    where: { id },
    data: { isActive: false },
    select: { id: true, code: true, isActive: true }
  });
  await writeAuditLog({
    action: "deactivate_coupon",
    entityType: "coupon",
    entityId: coupon.id,
    entityLabel: coupon.code,
    after: { isActive: coupon.isActive }
  });
  revalidatePath("/admin/coupons");
  revalidatePath(`/admin/coupons/${id}`);
  redirect(couponsPath({ saved: "deactivated" }));
}

export async function deleteAdminCoupon(formData: FormData) {
  await requireSuperAdmin("/admin/coupons");
  const id = text(formData.get("id"));
  if (!id) redirect("/admin/coupons?error=missing_id");

  const [redemptionCount, customerUsageCount] = await Promise.all([
    prisma.couponRedemption.count({ where: { couponId: id } }),
    prisma.couponCustomerUsage.count({ where: { couponId: id } })
  ]);

  if (redemptionCount > 0 || customerUsageCount > 0) {
    const coupon = await prisma.coupon.update({
      where: { id },
      data: { isActive: false },
      select: { id: true, code: true, isActive: true }
    });
    await writeAuditLog({
      action: "deactivate_coupon",
      entityType: "coupon",
      entityId: coupon.id,
      entityLabel: coupon.code,
      metadata: { redemptionCount, customerUsageCount },
      after: { isActive: coupon.isActive }
    });
    revalidatePath("/admin/coupons");
    redirect(couponsPath({ saved: "deactivated_used" }));
  }

  const coupon = await prisma.coupon.delete({ where: { id } });
  await writeAuditLog({
    action: "delete_coupon",
    entityType: "coupon",
    entityId: id,
    entityLabel: coupon.code,
    before: coupon,
    after: { deleted: true }
  });
  revalidatePath("/admin/coupons");
  redirect(couponsPath({ saved: "deleted" }));
}
