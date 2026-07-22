import { createHash } from "crypto";

export type CouponCustomerIdentity = {
  identityType: "user" | "email";
  identityHash: string;
};

export function buildCouponCustomerIdentity({
  userId,
  email
}: {
  userId?: string | null;
  email?: string | null;
}): CouponCustomerIdentity | null {
  const normalizedUserId = userId?.trim();
  const normalizedEmail = email?.trim().toLowerCase();
  const identityType = normalizedUserId ? "user" : normalizedEmail ? "email" : null;
  const value = normalizedUserId || normalizedEmail;

  if (!identityType || !value) {
    return null;
  }

  return {
    identityType,
    identityHash: createHash("sha256").update(value).digest("hex")
  };
}
