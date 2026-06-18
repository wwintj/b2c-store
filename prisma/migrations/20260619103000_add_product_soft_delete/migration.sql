-- Add product soft delete fields for admin recycle-bin style deletion.
ALTER TABLE `products`
  ADD COLUMN `deletedAt` DATETIME(3) NULL,
  ADD COLUMN `deletedById` VARCHAR(191) NULL;

CREATE INDEX `products_deletedAt_idx` ON `products`(`deletedAt`);
