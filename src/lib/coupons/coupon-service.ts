import type { Prisma, Coupon } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const couponTypes = ["fixed_amount", "percentage"] as const;

export type CouponType = (typeof couponTypes)[number];

export type CouponValidationError =
  | "missing_code"
  | "invalid_coupon"
  | "coupon_inactive"
  | "coupon_not_started"
  | "coupon_expired"
  | "minimum_not_met"
  | "usage_limit_reached"
  | "per_user_limit_reached"
  | "currency_mismatch";

type CouponClient = Prisma.TransactionClient | typeof prisma;

export type CouponValidationResult =
  | {
      valid: true;
      coupon: Coupon;
      code: string;
      discountCents: bigint;
    }
  | {
      valid: false;
      code: string;
      discountCents: bigint;
      error: CouponValidationError;
    };

export function normalizeCouponCode(value: string) {
  return value.trim().toUpperCase();
}

export function isCouponType(value: string): value is CouponType {
  return couponTypes.includes(value as CouponType);
}

export function decimalToCents(value: { toString(): string } | string | number | null | undefined) {
  if (value === null || value === undefined || value === "") {
    return BigInt(0);
  }

  const text = typeof value === "number" ? value.toFixed(2) : value.toString();
  const normalized = text.trim();
  const sign = normalized.startsWith("-") ? -1 : 1;
  const unsigned = normalized.replace(/^-/, "");
  const [wholeRaw = "0", fractionRaw = ""] = unsigned.split(".");
  const whole = BigInt(wholeRaw || "0") * BigInt(100);
  const fraction = BigInt((fractionRaw + "00").slice(0, 2));
  const cents = whole + fraction;

  return sign < 0 ? -cents : cents;
}

export function centsToDecimalString(cents: bigint) {
  const zero = BigInt(0);
  const hundred = BigInt(100);
  const sign = cents < zero ? "-" : "";
  const absoluteCents = cents < zero ? -cents : cents;
  const whole = absoluteCents / hundred;
  const fraction = absoluteCents % hundred;

  return `${sign}${whole.toString()}.${fraction.toString().padStart(2, "0")}`;
}

function calculateDiscountCents(coupon: Coupon, subtotalCents: bigint) {
  if (subtotalCents <= BigInt(0)) {
    return BigInt(0);
  }

  if (coupon.type === "fixed_amount") {
    const discount = decimalToCents(coupon.value);
    return discount > subtotalCents ? subtotalCents : discount;
  }

  if (coupon.type === "percentage") {
    const basisPoints = Math.round(Number(coupon.value.toString()) * 100);
    let discount = (subtotalCents * BigInt(basisPoints) + BigInt(5000)) / BigInt(10000);
    const maxDiscountCents = decimalToCents(coupon.maxDiscountAmount);
    if (maxDiscountCents > BigInt(0) && discount > maxDiscountCents) {
      discount = maxDiscountCents;
    }

    return discount > subtotalCents ? subtotalCents : discount;
  }

  return BigInt(0);
}

export async function validateCouponForCheckout({
  code,
  userId,
  email,
  subtotalCents,
  currency,
  client = prisma
}: {
  code: string;
  userId?: string | null;
  email?: string | null;
  subtotalCents: bigint;
  shippingCents?: bigint;
  taxCents?: bigint;
  currency: string;
  client?: CouponClient;
}): Promise<CouponValidationResult> {
  const normalizedCode = normalizeCouponCode(code);
  if (!normalizedCode) {
    return {
      valid: false,
      code: normalizedCode,
      discountCents: BigInt(0),
      error: "missing_code"
    };
  }

  const coupon = await client.coupon.findUnique({
    where: { code: normalizedCode }
  });

  if (!coupon) {
    return {
      valid: false,
      code: normalizedCode,
      discountCents: BigInt(0),
      error: "invalid_coupon"
    };
  }

  const now = new Date();
  if (!coupon.isActive) {
    return { valid: false, code: normalizedCode, discountCents: BigInt(0), error: "coupon_inactive" };
  }

  if (coupon.startsAt && coupon.startsAt > now) {
    return { valid: false, code: normalizedCode, discountCents: BigInt(0), error: "coupon_not_started" };
  }

  if (coupon.endsAt && coupon.endsAt < now) {
    return { valid: false, code: normalizedCode, discountCents: BigInt(0), error: "coupon_expired" };
  }

  if (coupon.currency.toUpperCase() !== currency.toUpperCase()) {
    return { valid: false, code: normalizedCode, discountCents: BigInt(0), error: "currency_mismatch" };
  }

  const minOrderCents = decimalToCents(coupon.minOrderAmount);
  if (minOrderCents > BigInt(0) && subtotalCents < minOrderCents) {
    return { valid: false, code: normalizedCode, discountCents: BigInt(0), error: "minimum_not_met" };
  }

  if (coupon.usageLimit !== null && coupon.usageCount >= coupon.usageLimit) {
    return { valid: false, code: normalizedCode, discountCents: BigInt(0), error: "usage_limit_reached" };
  }

  if (coupon.perUserLimit !== null && (userId || email)) {
    const usedCount = await client.couponRedemption.count({
      where: {
        couponId: coupon.id,
        OR: [
          ...(userId ? [{ userId }] : []),
          ...(email ? [{ email: email.toLowerCase() }] : [])
        ]
      }
    });

    if (usedCount >= coupon.perUserLimit) {
      return {
        valid: false,
        code: normalizedCode,
        discountCents: BigInt(0),
        error: "per_user_limit_reached"
      };
    }
  }

  const discountCents = calculateDiscountCents(coupon, subtotalCents);
  return {
    valid: true,
    coupon,
    code: normalizedCode,
    discountCents
  };
}
