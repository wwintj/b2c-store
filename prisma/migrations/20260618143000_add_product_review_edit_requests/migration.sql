CREATE TABLE `product_review_edit_requests` (
  `id` VARCHAR(191) NOT NULL,
  `reviewId` VARCHAR(191) NOT NULL,
  `productId` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NULL,
  `rating` INTEGER NOT NULL,
  `title` VARCHAR(191) NULL,
  `content` TEXT NOT NULL,
  `status` VARCHAR(191) NOT NULL DEFAULT 'pending',
  `adminNote` TEXT NULL,
  `reviewedAt` DATETIME(3) NULL,
  `reviewedById` VARCHAR(191) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,

  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE INDEX `product_review_edit_requests_reviewId_idx` ON `product_review_edit_requests`(`reviewId`);
CREATE INDEX `product_review_edit_requests_productId_idx` ON `product_review_edit_requests`(`productId`);
CREATE INDEX `product_review_edit_requests_userId_idx` ON `product_review_edit_requests`(`userId`);
CREATE INDEX `product_review_edit_requests_status_idx` ON `product_review_edit_requests`(`status`);

ALTER TABLE `product_review_edit_requests`
  ADD CONSTRAINT `product_review_edit_requests_reviewId_fkey`
  FOREIGN KEY (`reviewId`) REFERENCES `product_reviews`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `product_review_edit_requests`
  ADD CONSTRAINT `product_review_edit_requests_productId_fkey`
  FOREIGN KEY (`productId`) REFERENCES `products`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `product_review_edit_requests`
  ADD CONSTRAINT `product_review_edit_requests_userId_fkey`
  FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
