ALTER TABLE `orders`
  ADD COLUMN `discountAmount` DECIMAL(10, 2) NOT NULL DEFAULT 0,
  ADD COLUMN `couponCode` VARCHAR(191) NULL;

CREATE TABLE `coupons` (
  `id` VARCHAR(191) NOT NULL,
  `code` VARCHAR(191) NOT NULL,
  `type` VARCHAR(191) NOT NULL,
  `value` DECIMAL(10, 2) NOT NULL,
  `currency` VARCHAR(191) NOT NULL DEFAULT 'USD',
  `minOrderAmount` DECIMAL(10, 2) NULL,
  `maxDiscountAmount` DECIMAL(10, 2) NULL,
  `usageLimit` INTEGER NULL,
  `usageCount` INTEGER NOT NULL DEFAULT 0,
  `perUserLimit` INTEGER NULL,
  `startsAt` DATETIME(3) NULL,
  `endsAt` DATETIME(3) NULL,
  `isActive` BOOLEAN NOT NULL DEFAULT true,
  `adminNote` TEXT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,

  UNIQUE INDEX `coupons_code_key`(`code`),
  INDEX `coupons_code_idx`(`code`),
  INDEX `coupons_isActive_idx`(`isActive`),
  INDEX `coupons_startsAt_idx`(`startsAt`),
  INDEX `coupons_endsAt_idx`(`endsAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `coupon_redemptions` (
  `id` VARCHAR(191) NOT NULL,
  `couponId` VARCHAR(191) NOT NULL,
  `orderId` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NULL,
  `email` VARCHAR(191) NULL,
  `code` VARCHAR(191) NOT NULL,
  `amount` DECIMAL(10, 2) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  INDEX `coupon_redemptions_couponId_idx`(`couponId`),
  INDEX `coupon_redemptions_orderId_idx`(`orderId`),
  INDEX `coupon_redemptions_userId_idx`(`userId`),
  INDEX `coupon_redemptions_email_idx`(`email`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `coupon_redemptions`
  ADD CONSTRAINT `coupon_redemptions_couponId_fkey`
  FOREIGN KEY (`couponId`) REFERENCES `coupons`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `coupon_redemptions_orderId_fkey`
  FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `coupon_redemptions_userId_fkey`
  FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
