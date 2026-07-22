import { releaseOrderCouponReservation } from "../src/lib/coupons/coupon-lifecycle";
import { prisma } from "../src/lib/prisma";

async function main() {
  const now = new Date();
  const reservations = await prisma.couponRedemption.findMany({
    where: {
      status: "reserved",
      reservationExpiresAt: { lte: now }
    },
    orderBy: [{ couponId: "asc" }, { orderId: "asc" }],
    select: { orderId: true }
  });

  let released = 0;
  let errors = 0;
  for (const reservation of reservations) {
    try {
      const result = await prisma.$transaction((tx) => releaseOrderCouponReservation({
        client: tx,
        orderId: reservation.orderId,
        reason: "expired",
        source: "maintenance_script",
        now
      }));
      if (result.changed) released += 1;
    } catch (error) {
      errors += 1;
      console.error("Failed to release an expired coupon reservation", {
        orderId: reservation.orderId,
        error: error instanceof Error ? error.message : "unknown"
      });
    }
  }

  console.log(JSON.stringify({ scanned: reservations.length, released, errors }));
  if (errors > 0) process.exitCode = 1;
}

main()
  .catch((error) => {
    console.error("Coupon reservation cleanup failed", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
