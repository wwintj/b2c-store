ALTER TABLE `products`
  ADD COLUMN `stockQuantity` INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN `trackInventory` BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN `allowBackorder` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `lowStockThreshold` INTEGER NOT NULL DEFAULT 5;

ALTER TABLE `product_variants`
  ADD COLUMN `trackInventory` BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN `allowBackorder` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `lowStockThreshold` INTEGER NOT NULL DEFAULT 5;

ALTER TABLE `orders`
  ADD COLUMN `inventoryDeductedAt` DATETIME(3) NULL;
