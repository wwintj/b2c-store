CREATE TEMPORARY TABLE `_coupon_redemption_order_guard` (
  `orderId` VARCHAR(191) NOT NULL,
  UNIQUE INDEX `_coupon_redemption_order_guard_orderId_key` (`orderId`)
);

INSERT INTO `_coupon_redemption_order_guard` (`orderId`)
SELECT `orderId`
FROM `coupon_redemptions`;

DROP TEMPORARY TABLE `_coupon_redemption_order_guard`;

ALTER TABLE `coupons`
  ADD COLUMN `reserved_count` INTEGER NOT NULL DEFAULT 0;

ALTER TABLE `coupon_redemptions`
  ADD COLUMN `status` VARCHAR(191) NOT NULL DEFAULT 'reserved',
  ADD COLUMN `reserved_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  ADD COLUMN `reservation_expires_at` DATETIME(3) NULL,
  ADD COLUMN `consumed_at` DATETIME(3) NULL,
  ADD COLUMN `released_at` DATETIME(3) NULL,
  ADD COLUMN `release_reason` VARCHAR(191) NULL,
  ADD COLUMN `identity_type` VARCHAR(191) NULL,
  ADD COLUMN `identity_hash` VARCHAR(191) NULL;

UPDATE `coupon_redemptions` AS `redemption`
INNER JOIN `orders` AS `order_record` ON `order_record`.`id` = `redemption`.`orderId`
SET
  `redemption`.`status` = CASE
    WHEN `order_record`.`paymentStatus` = 'paid' THEN 'consumed'
    WHEN `order_record`.`status` = 'cancelled' OR `order_record`.`deletedAt` IS NOT NULL THEN 'released'
    ELSE 'reserved'
  END,
  `redemption`.`reserved_at` = `redemption`.`createdAt`,
  `redemption`.`reservation_expires_at` = NULL,
  `redemption`.`consumed_at` = CASE
    WHEN `order_record`.`paymentStatus` = 'paid' THEN COALESCE(`order_record`.`paidAt`, `redemption`.`createdAt`)
    ELSE NULL
  END,
  `redemption`.`released_at` = CASE
    WHEN `order_record`.`paymentStatus` <> 'paid'
      AND (`order_record`.`status` = 'cancelled' OR `order_record`.`deletedAt` IS NOT NULL)
      THEN COALESCE(`order_record`.`updatedAt`, `redemption`.`createdAt`)
    ELSE NULL
  END,
  `redemption`.`release_reason` = CASE
    WHEN `order_record`.`paymentStatus` <> 'paid' AND `order_record`.`deletedAt` IS NOT NULL THEN 'deleted'
    WHEN `order_record`.`paymentStatus` <> 'paid' AND `order_record`.`status` = 'cancelled' THEN 'cancelled'
    ELSE NULL
  END,
  `redemption`.`identity_type` = CASE
    WHEN `redemption`.`userId` IS NOT NULL AND `redemption`.`userId` <> '' THEN 'user'
    WHEN `redemption`.`email` IS NOT NULL AND TRIM(`redemption`.`email`) <> '' THEN 'email'
    ELSE NULL
  END,
  `redemption`.`identity_hash` = CASE
    WHEN `redemption`.`userId` IS NOT NULL AND `redemption`.`userId` <> '' THEN LOWER(SHA2(`redemption`.`userId`, 256))
    WHEN `redemption`.`email` IS NOT NULL AND TRIM(`redemption`.`email`) <> '' THEN LOWER(SHA2(LOWER(TRIM(`redemption`.`email`)), 256))
    ELSE NULL
  END;

UPDATE `coupons` AS `coupon`
SET
  `coupon`.`usageCount` = (
    SELECT COUNT(*)
    FROM `coupon_redemptions` AS `redemption`
    WHERE `redemption`.`couponId` = `coupon`.`id` AND `redemption`.`status` = 'consumed'
  ),
  `coupon`.`reserved_count` = (
    SELECT COUNT(*)
    FROM `coupon_redemptions` AS `redemption`
    WHERE `redemption`.`couponId` = `coupon`.`id` AND `redemption`.`status` = 'reserved'
  );

CREATE TABLE `coupon_customer_usage` (
  `id` VARCHAR(191) NOT NULL,
  `coupon_id` VARCHAR(191) NOT NULL,
  `identity_type` VARCHAR(191) NOT NULL,
  `identity_hash` VARCHAR(191) NOT NULL,
  `reserved_count` INTEGER NOT NULL DEFAULT 0,
  `consumed_count` INTEGER NOT NULL DEFAULT 0,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,

  UNIQUE INDEX `coupon_customer_usage_coupon_id_identity_type_identity_hash_key`(`coupon_id`, `identity_type`, `identity_hash`),
  INDEX `coupon_customer_usage_coupon_id_idx`(`coupon_id`),
  INDEX `coupon_customer_usage_identity_type_identity_hash_idx`(`identity_type`, `identity_hash`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO `coupon_customer_usage` (
  `id`,
  `coupon_id`,
  `identity_type`,
  `identity_hash`,
  `reserved_count`,
  `consumed_count`,
  `created_at`,
  `updated_at`
)
SELECT
  CONCAT('legacy_', SHA2(CONCAT(`couponId`, ':', `identity_type`, ':', `identity_hash`), 256)),
  `couponId`,
  `identity_type`,
  `identity_hash`,
  SUM(CASE WHEN `status` = 'reserved' THEN 1 ELSE 0 END),
  SUM(CASE WHEN `status` = 'consumed' THEN 1 ELSE 0 END),
  MIN(`createdAt`),
  CURRENT_TIMESTAMP(3)
FROM `coupon_redemptions`
WHERE `identity_type` IS NOT NULL
  AND `identity_hash` IS NOT NULL
  AND `status` IN ('reserved', 'consumed')
GROUP BY `couponId`, `identity_type`, `identity_hash`;

ALTER TABLE `coupon_redemptions`
  ADD UNIQUE INDEX `coupon_redemptions_orderId_key`(`orderId`);

ALTER TABLE `coupon_redemptions`
  DROP INDEX `coupon_redemptions_orderId_idx`,
  ADD INDEX `coupon_redemptions_couponId_status_idx`(`couponId`, `status`),
  ADD INDEX `coupon_redemptions_status_reservation_expires_at_idx`(`status`, `reservation_expires_at`),
  ADD INDEX `coupon_redemptions_identity_type_identity_hash_idx`(`identity_type`, `identity_hash`);

ALTER TABLE `coupon_customer_usage`
  ADD CONSTRAINT `coupon_customer_usage_coupon_id_fkey`
  FOREIGN KEY (`coupon_id`) REFERENCES `coupons`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
