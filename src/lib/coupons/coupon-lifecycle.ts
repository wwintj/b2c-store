import { randomUUID } from "crypto";
import { Prisma, type Coupon } from "@prisma/client";
import { buildCouponCustomerIdentity, type CouponCustomerIdentity } from "@/lib/coupons/coupon-identity";
import {
  calculateCouponDiscountCents,
  normalizeCouponCode,
  type CouponReleaseReason,
  type CouponValidationError,
  validateCouponRecord
} from "@/lib/coupons/coupon-service";
import { prisma } from "@/lib/prisma";

export const DEFAULT_COUPON_RESERVATION_TTL_HOURS = 24;

type Tx = Prisma.TransactionClient;

type ReservationError = {
  valid: false;
  code: string;
  discountCents: bigint;
  error: CouponValidationError;
};

export type CouponReservationResult = ReservationError | {
  valid: true;
  coupon: Coupon;
  code: string;
  discountCents: bigint;
  identityType: CouponCustomerIdentity["identityType"];
  identityHash: string;
  reservationExpiresAt: Date;
};

type RedemptionSnapshot = {
  id: string;
  couponId: string;
  orderId: string;
  code: string;
  status: string;
  releaseReason: string | null;
  identityType: string | null;
  identityHash: string | null;
  reservationExpiresAt: Date | null;
};

async function lockCoupon(tx: Tx, input: { id?: string; code?: string }) {
  const rows = input.id
    ? await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`SELECT id FROM coupons WHERE id = ${input.id} LIMIT 1 FOR UPDATE`)
    : await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`SELECT id FROM coupons WHERE code = ${input.code ?? ""} LIMIT 1 FOR UPDATE`);
  return rows[0]?.id ?? null;
}

async function ensureAndLockCustomerUsage(tx: Tx, couponId: string, identity: CouponCustomerIdentity) {
  await tx.$executeRaw(Prisma.sql`
    INSERT IGNORE INTO coupon_customer_usage (
      id, coupon_id, identity_type, identity_hash, reserved_count, consumed_count, created_at, updated_at
    ) VALUES (
      ${randomUUID()}, ${couponId}, ${identity.identityType}, ${identity.identityHash}, 0, 0, NOW(3), NOW(3)
    )
  `);
  await tx.$queryRaw(Prisma.sql`
    SELECT id FROM coupon_customer_usage
    WHERE coupon_id = ${couponId}
      AND identity_type = ${identity.identityType}
      AND identity_hash = ${identity.identityHash}
    LIMIT 1 FOR UPDATE
  `);

  return tx.couponCustomerUsage.findUniqueOrThrow({
    where: {
      couponId_identityType_identityHash: {
        couponId,
        identityType: identity.identityType,
        identityHash: identity.identityHash
      }
    }
  });
}

async function lockRedemption(tx: Tx, redemptionId: string) {
  await tx.$queryRaw(Prisma.sql`
    SELECT id FROM coupon_redemptions WHERE id = ${redemptionId} LIMIT 1 FOR UPDATE
  `);
  return tx.couponRedemption.findUnique({ where: { id: redemptionId } });
}

async function writeLifecycleAudit(tx: Tx, input: {
  action: string;
  couponId: string;
  couponCode: string;
  orderId: string;
  identityType?: string | null;
  identityHash?: string | null;
  previousStatus?: string | null;
  nextStatus: string;
  releaseReason?: string | null;
  source?: string | null;
  reservedCount: number;
  usageCount: number;
  extra?: Record<string, string | number | boolean | null>;
}) {
  await tx.auditLog.create({
    data: {
      action: input.action,
      entityType: "coupon",
      entityId: input.couponId,
      entityLabel: input.couponCode,
      metadata: {
        orderId: input.orderId,
        identityType: input.identityType ?? null,
        identityHashPrefix: input.identityHash?.slice(0, 8) ?? null,
        previousStatus: input.previousStatus ?? null,
        nextStatus: input.nextStatus,
        releaseReason: input.releaseReason ?? null,
        source: input.source ?? null,
        reservedCount: input.reservedCount,
        usageCount: input.usageCount,
        ...(input.extra ?? {})
      } as Prisma.InputJsonValue
    }
  });
}

function reservationError(code: string, error: CouponValidationError): ReservationError {
  return { valid: false, code, discountCents: BigInt(0), error };
}

export async function reserveCouponForCheckout({
  code,
  userId,
  email,
  subtotalCents,
  currency,
  client,
  now = new Date()
}: {
  code: string;
  userId?: string | null;
  email?: string | null;
  subtotalCents: bigint;
  currency: string;
  client: Tx;
  now?: Date;
}): Promise<CouponReservationResult> {
  const normalizedCode = normalizeCouponCode(code);
  if (!normalizedCode) return reservationError(normalizedCode, "missing_code");

  // Every lifecycle transition locks Coupon before CustomerUsage to avoid lock inversion.
  const couponId = await lockCoupon(client, { code: normalizedCode });
  if (!couponId) return reservationError(normalizedCode, "invalid_coupon");

  await releaseExpiredCouponReservations({ client, couponId, now });
  const coupon = await client.coupon.findUniqueOrThrow({ where: { id: couponId } });
  const validationError = validateCouponRecord({ coupon, subtotalCents, currency, now });
  if (validationError) return reservationError(normalizedCode, validationError);

  const identity = buildCouponCustomerIdentity({ userId, email });
  if (!identity) return reservationError(normalizedCode, "invalid_coupon");
  const customerUsage = await ensureAndLockCustomerUsage(client, coupon.id, identity);

  if (
    coupon.perUserLimit !== null
    && customerUsage.reservedCount + customerUsage.consumedCount >= coupon.perUserLimit
  ) {
    return reservationError(normalizedCode, "per_user_limit_reached");
  }

  const reservationExpiresAt = new Date(now.getTime() + DEFAULT_COUPON_RESERVATION_TTL_HOURS * 60 * 60 * 1000);
  const nextReservedCount = coupon.reservedCount + 1;
  await client.coupon.update({
    where: { id: coupon.id },
    data: { reservedCount: nextReservedCount }
  });
  await client.couponCustomerUsage.update({
    where: { id: customerUsage.id },
    data: { reservedCount: customerUsage.reservedCount + 1 }
  });

  return {
    valid: true,
    coupon: { ...coupon, reservedCount: nextReservedCount },
    code: normalizedCode,
    discountCents: calculateCouponDiscountCents(coupon, subtotalCents),
    identityType: identity.identityType,
    identityHash: identity.identityHash,
    reservationExpiresAt
  };
}

export async function createReservedCouponRedemption({
  client,
  reservation,
  orderId,
  userId,
  email,
  amount
}: {
  client: Tx;
  reservation: Extract<CouponReservationResult, { valid: true }>;
  orderId: string;
  userId?: string | null;
  email?: string | null;
  amount: string;
}) {
  const redemption = await client.couponRedemption.create({
    data: {
      couponId: reservation.coupon.id,
      orderId,
      userId: userId ?? null,
      email: email?.trim().toLowerCase() || null,
      code: reservation.code,
      amount,
      status: "reserved",
      reservedAt: new Date(),
      reservationExpiresAt: reservation.reservationExpiresAt,
      identityType: reservation.identityType,
      identityHash: reservation.identityHash
    }
  });
  await writeLifecycleAudit(client, {
    action: "reserve_coupon",
    couponId: reservation.coupon.id,
    couponCode: reservation.code,
    orderId,
    identityType: reservation.identityType,
    identityHash: reservation.identityHash,
    nextStatus: "reserved",
    reservedCount: reservation.coupon.reservedCount,
    usageCount: reservation.coupon.usageCount
  });
  return redemption;
}

async function redemptionSnapshot(tx: Tx, orderId: string): Promise<RedemptionSnapshot | null> {
  return tx.couponRedemption.findUnique({
    where: { orderId },
    select: {
      id: true,
      couponId: true,
      orderId: true,
      code: true,
      status: true,
      releaseReason: true,
      identityType: true,
      identityHash: true,
      reservationExpiresAt: true
    }
  });
}

function identityFromRedemption(redemption: RedemptionSnapshot): CouponCustomerIdentity | null {
  if (
    (redemption.identityType === "user" || redemption.identityType === "email")
    && redemption.identityHash
  ) {
    return { identityType: redemption.identityType, identityHash: redemption.identityHash };
  }
  return null;
}

export async function consumeOrderCouponReservation({
  client,
  orderId,
  source,
  latePaymentContext,
  now = new Date()
}: {
  client: Tx;
  orderId: string;
  source: string;
  latePaymentContext?: {
    orderWasDeleted: boolean;
    previousDeletedAt: Date | null;
  };
  now?: Date;
}) {
  const initial = await redemptionSnapshot(client, orderId);
  if (!initial) return { changed: false, previousStatus: null };

  await lockCoupon(client, { id: initial.couponId });
  const identity = identityFromRedemption(initial);
  const customerUsage = identity
    ? await ensureAndLockCustomerUsage(client, initial.couponId, identity)
    : null;
  const redemption = await lockRedemption(client, initial.id);
  if (!redemption || redemption.status === "consumed") {
    return { changed: false, previousStatus: redemption?.status ?? null };
  }

  const coupon = await client.coupon.findUniqueOrThrow({ where: { id: initial.couponId } });
  const wasReserved = redemption.status === "reserved";
  const wasReleased = redemption.status === "released";
  const nextReservedCount = wasReserved ? Math.max(0, coupon.reservedCount - 1) : coupon.reservedCount;
  const nextUsageCount = coupon.usageCount + 1;
  const nextCustomerReserved = customerUsage && wasReserved
    ? Math.max(0, customerUsage.reservedCount - 1)
    : customerUsage?.reservedCount ?? 0;
  const nextCustomerConsumed = customerUsage ? customerUsage.consumedCount + 1 : 0;

  await client.coupon.update({
    where: { id: coupon.id },
    data: { reservedCount: nextReservedCount, usageCount: nextUsageCount }
  });
  if (customerUsage) {
    await client.couponCustomerUsage.update({
      where: { id: customerUsage.id },
      data: { reservedCount: nextCustomerReserved, consumedCount: nextCustomerConsumed }
    });
  }
  await client.couponRedemption.update({
    where: { id: redemption.id },
    data: { status: "consumed", consumedAt: now }
  });

  const exceededUsageLimit = coupon.usageLimit !== null && nextUsageCount > coupon.usageLimit;
  const exceededPerUserLimit = Boolean(
    customerUsage
    && coupon.perUserLimit !== null
    && nextCustomerConsumed + nextCustomerReserved > coupon.perUserLimit
  );
  await writeLifecycleAudit(client, {
    action: wasReleased ? "consume_released_coupon_reservation" : "consume_coupon",
    couponId: coupon.id,
    couponCode: redemption.code,
    orderId,
    identityType: redemption.identityType,
    identityHash: redemption.identityHash,
    previousStatus: redemption.status,
    nextStatus: "consumed",
    releaseReason: redemption.releaseReason,
    source,
    reservedCount: nextReservedCount,
    usageCount: nextUsageCount,
    extra: wasReleased ? {
      orderWasDeleted: latePaymentContext?.orderWasDeleted ?? false,
      previousDeletedAt: latePaymentContext?.previousDeletedAt?.toISOString() ?? null,
      paymentSource: source,
      exceededUsageLimit,
      exceededPerUserLimit
    } : undefined
  });
  return { changed: true, previousStatus: redemption.status, latePayment: wasReleased };
}

export async function releaseOrderCouponReservation({
  client,
  orderId,
  reason,
  source = reason,
  now = new Date()
}: {
  client: Tx;
  orderId: string;
  reason: CouponReleaseReason;
  source?: string;
  now?: Date;
}) {
  const initial = await redemptionSnapshot(client, orderId);
  if (!initial) return { changed: false, previousStatus: null };

  await lockCoupon(client, { id: initial.couponId });
  const identity = identityFromRedemption(initial);
  const customerUsage = identity
    ? await ensureAndLockCustomerUsage(client, initial.couponId, identity)
    : null;
  const redemption = await lockRedemption(client, initial.id);
  if (!redemption || redemption.status !== "reserved") {
    return { changed: false, previousStatus: redemption?.status ?? null };
  }

  const coupon = await client.coupon.findUniqueOrThrow({ where: { id: initial.couponId } });
  const nextReservedCount = Math.max(0, coupon.reservedCount - 1);
  const nextCustomerReserved = customerUsage ? Math.max(0, customerUsage.reservedCount - 1) : 0;

  await client.coupon.update({
    where: { id: coupon.id },
    data: { reservedCount: nextReservedCount }
  });
  if (customerUsage) {
    await client.couponCustomerUsage.update({
      where: { id: customerUsage.id },
      data: { reservedCount: nextCustomerReserved }
    });
  }
  await client.couponRedemption.update({
    where: { id: redemption.id },
    data: { status: "released", releasedAt: now, releaseReason: reason }
  });
  await writeLifecycleAudit(client, {
    action: reason === "expired" ? "expire_coupon_reservation" : "release_coupon",
    couponId: coupon.id,
    couponCode: redemption.code,
    orderId,
    identityType: redemption.identityType,
    identityHash: redemption.identityHash,
    previousStatus: redemption.status,
    nextStatus: "released",
    releaseReason: reason,
    source,
    reservedCount: nextReservedCount,
    usageCount: coupon.usageCount
  });
  return { changed: true, previousStatus: redemption.status };
}

export async function releaseExpiredCouponReservations({
  client,
  couponId,
  now = new Date()
}: {
  client: Tx;
  couponId?: string;
  now?: Date;
}) {
  const couponIds = couponId
    ? [couponId]
    : (await client.couponRedemption.findMany({
        where: { status: "reserved", reservationExpiresAt: { lte: now } },
        distinct: ["couponId"],
        select: { couponId: true },
        orderBy: { couponId: "asc" }
      })).map((item) => item.couponId);
  let scanned = 0;
  let released = 0;

  for (const currentCouponId of couponIds.sort()) {
    await lockCoupon(client, { id: currentCouponId });
    const expired = await client.couponRedemption.findMany({
      where: {
        couponId: currentCouponId,
        status: "reserved",
        reservationExpiresAt: { lte: now }
      },
      orderBy: [{ identityHash: "asc" }, { orderId: "asc" }],
      select: { orderId: true }
    });
    scanned += expired.length;
    for (const redemption of expired) {
      const result = await releaseOrderCouponReservation({
        client,
        orderId: redemption.orderId,
        reason: "expired",
        source: "reservation_cleanup",
        now
      });
      if (result.changed) released += 1;
    }
  }
  return { scanned, released };
}

async function assertReservationPayableInTransaction(tx: Tx, orderId: string, now: Date) {
  const redemption = await redemptionSnapshot(tx, orderId);
  if (!redemption || redemption.status === "consumed") return { ok: true as const };
  if (redemption.status === "released") {
    return { ok: false as const, error: "coupon_reservation_expired" as const };
  }
  if (redemption.reservationExpiresAt && redemption.reservationExpiresAt <= now) {
    await releaseOrderCouponReservation({
      client: tx,
      orderId,
      reason: "expired",
      source: "payment_preflight",
      now
    });
    return { ok: false as const, error: "coupon_reservation_expired" as const };
  }
  return { ok: true as const };
}

export async function assertOrderCouponReservationPayable({
  orderId,
  client,
  now = new Date()
}: {
  orderId: string;
  client?: Tx;
  now?: Date;
}) {
  if (client) return assertReservationPayableInTransaction(client, orderId, now);
  return prisma.$transaction((tx) => assertReservationPayableInTransaction(tx, orderId, now));
}
