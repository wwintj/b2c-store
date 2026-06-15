ALTER TABLE `orders`
  ADD COLUMN `adminNote` TEXT NULL,
  ADD COLUMN `trackingCarrier` VARCHAR(191) NULL,
  ADD COLUMN `trackingNumber` VARCHAR(191) NULL,
  ADD COLUMN `trackingUrl` VARCHAR(191) NULL,
  ADD COLUMN `shippedAt` DATETIME(3) NULL,
  ADD COLUMN `deletedAt` DATETIME(3) NULL;

CREATE INDEX `orders_deletedAt_idx` ON `orders`(`deletedAt`);
