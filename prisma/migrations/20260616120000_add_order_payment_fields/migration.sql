ALTER TABLE `orders`
  ADD COLUMN `paymentProvider` VARCHAR(191) NULL,
  ADD COLUMN `paymentReference` VARCHAR(191) NULL,
  ADD COLUMN `paidAt` DATETIME(3) NULL;

