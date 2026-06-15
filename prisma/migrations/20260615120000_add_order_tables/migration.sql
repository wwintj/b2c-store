CREATE TABLE `orders` (
  `id` VARCHAR(191) NOT NULL,
  `orderNumber` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NULL,
  `email` VARCHAR(191) NOT NULL,
  `name` VARCHAR(191) NOT NULL,
  `phone` VARCHAR(191) NULL,
  `status` VARCHAR(191) NOT NULL DEFAULT 'pending',
  `paymentStatus` VARCHAR(191) NOT NULL DEFAULT 'unpaid',
  `currency` VARCHAR(191) NOT NULL DEFAULT 'USD',
  `subtotalAmount` DECIMAL(10, 2) NOT NULL,
  `shippingAmount` DECIMAL(10, 2) NOT NULL DEFAULT 0,
  `taxAmount` DECIMAL(10, 2) NOT NULL DEFAULT 0,
  `totalAmount` DECIMAL(10, 2) NOT NULL,
  `shippingName` VARCHAR(191) NULL,
  `shippingPhone` VARCHAR(191) NULL,
  `shippingCountry` VARCHAR(191) NULL,
  `shippingState` VARCHAR(191) NULL,
  `shippingCity` VARCHAR(191) NULL,
  `shippingAddress` VARCHAR(191) NULL,
  `shippingZip` VARCHAR(191) NULL,
  `customerNote` TEXT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,

  UNIQUE INDEX `orders_orderNumber_key`(`orderNumber`),
  INDEX `orders_userId_idx`(`userId`),
  INDEX `orders_status_idx`(`status`),
  INDEX `orders_paymentStatus_idx`(`paymentStatus`),
  INDEX `orders_createdAt_idx`(`createdAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `order_items` (
  `id` VARCHAR(191) NOT NULL,
  `orderId` VARCHAR(191) NOT NULL,
  `productId` VARCHAR(191) NULL,
  `productName` VARCHAR(191) NOT NULL,
  `productSlug` VARCHAR(191) NULL,
  `imageUrl` VARCHAR(191) NULL,
  `quantity` INTEGER NOT NULL,
  `unitPrice` DECIMAL(10, 2) NOT NULL,
  `totalPrice` DECIMAL(10, 2) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  INDEX `order_items_orderId_idx`(`orderId`),
  INDEX `order_items_productId_idx`(`productId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `orders`
  ADD CONSTRAINT `orders_userId_fkey`
  FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `order_items`
  ADD CONSTRAINT `order_items_orderId_fkey`
  FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `order_items_productId_fkey`
  FOREIGN KEY (`productId`) REFERENCES `products`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
