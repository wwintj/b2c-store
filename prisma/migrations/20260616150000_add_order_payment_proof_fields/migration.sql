ALTER TABLE `orders`
  ADD COLUMN `paymentProofImageUrl` VARCHAR(191) NULL,
  ADD COLUMN `paymentProofNote` TEXT NULL,
  ADD COLUMN `paymentSubmittedAt` DATETIME(3) NULL,
  ADD COLUMN `paymentReviewStatus` VARCHAR(191) NULL DEFAULT 'none',
  ADD COLUMN `paymentReviewedAt` DATETIME(3) NULL,
  ADD COLUMN `paymentReviewNote` TEXT NULL;
