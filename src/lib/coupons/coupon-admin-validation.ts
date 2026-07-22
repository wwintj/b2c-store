import { couponCodePattern, normalizeCouponCode } from "@/lib/coupons/coupon-service";

export type CouponAdminValidationError =
  | "invalid_code"
  | "invalid_fields"
  | "invalid_percentage"
  | "invalid_dates"
  | "invalid_usage_limit"
  | "invalid_per_user_limit";

export function validateCouponCode(value: string) {
  const code = normalizeCouponCode(value);
  if (!couponCodePattern.test(code)) throw new Error("invalid_code");
  return code;
}

export function parseCouponLimit(
  value: string,
  error: Extract<CouponAdminValidationError, "invalid_usage_limit" | "invalid_per_user_limit">
) {
  if (!value) return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) throw new Error(error);
  return parsed;
}

export function parseBrowserLocalDateTime(value: string, timezoneOffsetMinutes: number) {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match || !Number.isFinite(timezoneOffsetMinutes)) throw new Error("invalid_dates");
  const [, year, month, day, hour, minute] = match;
  const timestamp = Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute)
  ) + timezoneOffsetMinutes * 60_000;
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) throw new Error("invalid_dates");
  return date;
}

export function assertCouponDateRange(startsAt: Date | null, endsAt: Date | null) {
  if (startsAt && endsAt && endsAt.getTime() <= startsAt.getTime()) {
    throw new Error("invalid_dates");
  }
}
