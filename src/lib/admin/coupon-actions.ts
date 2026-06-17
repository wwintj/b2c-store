"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { normalizeCouponCode, isCouponType } from "@/lib/coupons/coupon-service";
import { prisma } from "@/lib/prisma";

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
    throw new Error("invalid_amount");
  }

  return new Prisma.Decimal(number.toFixed(2));
}

function integer(value: string) {
  if (!value) return null;
  const number = Number(value);
  if (!Number.isInteger(number) || number < 0) {
    throw new Error("invalid_number");
  }

  return number;
}

function dateValue(value: string) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error("invalid_date");
  }

  return date;
}

function couponsPath(params: Record<string, string>) {
  const query = new URLSearchParams(params).toString();
  return `/admin/coupons${query ? `?${query}` : ""}`;
}

function couponPath(id: string, params: Record<string, string>) {
  const query = new URLSearchParams(params).toString();
  return `/admin/coupons/${id}${query ? `?${query}` : ""}`;
}

function readCouponForm(formData: FormData) {
  const code = normalizeCouponCode(text(formData.get("code")));
  const type = text(formData.get("type"));
  const currency = (text(formData.get("currency")) || "USD").toUpperCase();
  const value = decimal(text(formData.get("value")));
  const minOrderAmount = decimal(text(formData.get("minOrderAmount")));
  const maxDiscountAmount = decimal(text(formData.get("maxDiscountAmount")));
  const usageLimit = integer(text(formData.get("usageLimit")));
  const perUserLimit = integer(text(formData.get("perUserLimit")));
  const startsAt = dateValue(text(formData.get("startsAt")));
  const endsAt = dateValue(text(formData.get("endsAt")));

  if (!code || !isCouponType(type) || !value || value.lte(0)) {
    throw new Error("invalid_fields");
  }

  if (type === "percentage" && (value.lte(0) || value.gt(100))) {
    throw new Error("invalid_percentage");
  }

  if (endsAt && startsAt && endsAt < startsAt) {
    throw new Error("invalid_dates");
  }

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

export async function createAdminCoupon(formData: FormData) {
  await requireSuperAdmin("/admin/coupons");
  let redirectTo = "";

  try {
    const data = readCouponForm(formData);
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
    const message = error instanceof Error ? error.message : "failed";
    if (message.includes("Unique constraint")) {
      redirect("/admin/coupons/new?error=duplicate");
    }
    redirect(`/admin/coupons/new?error=${encodeURIComponent(message)}`);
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
    const data = readCouponForm(formData);
    const beforeCoupon = await prisma.coupon.findUnique({ where: { id } });
    await prisma.coupon.update({
      where: { id },
      data
    });
    await writeAuditLog({
      action: "update_coupon",
      entityType: "coupon",
      entityId: id,
      entityLabel: data.code,
      before: beforeCoupon,
      after: data
    });
    revalidatePath("/admin/coupons");
    revalidatePath(`/admin/coupons/${id}`);
    redirectTo = couponPath(id, { saved: "1" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "failed";
    if (message.includes("Unique constraint")) {
      redirect(couponPath(id, { error: "duplicate" }));
    }
    redirect(couponPath(id, { error: message }));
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

  const redemptionCount = await prisma.couponRedemption.count({
    where: { couponId: id }
  });

  if (redemptionCount > 0) {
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
      metadata: { redemptionCount },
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
