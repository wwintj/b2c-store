ALTER TABLE `order_items`
  ADD COLUMN `productType` VARCHAR(191) NOT NULL DEFAULT 'physical',
  ADD COLUMN `digitalDeliveryStatus` VARCHAR(191) NULL DEFAULT 'pending',
  ADD COLUMN `digitalDownloadUrl` VARCHAR(191) NULL,
  ADD COLUMN `digitalLicenseKey` TEXT NULL,
  ADD COLUMN `digitalExpiresAt` DATETIME(3) NULL,
  ADD COLUMN `digitalDeliveredAt` DATETIME(3) NULL,
  ADD COLUMN `digitalDeliveryNote` TEXT NULL,
  ADD COLUMN `serviceStatus` VARCHAR(191) NULL DEFAULT 'pending',
  ADD COLUMN `serviceScheduledAt` DATETIME(3) NULL,
  ADD COLUMN `serviceCompletedAt` DATETIME(3) NULL,
  ADD COLUMN `serviceNote` TEXT NULL;

CREATE INDEX `order_items_productType_idx` ON `order_items`(`productType`);
