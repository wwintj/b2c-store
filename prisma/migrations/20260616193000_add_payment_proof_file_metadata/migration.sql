ALTER TABLE `orders`
  ADD COLUMN `paymentProofOriginalFileName` VARCHAR(191) NULL,
  ADD COLUMN `paymentProofStoredFileName` VARCHAR(191) NULL,
  ADD COLUMN `paymentProofMimeType` VARCHAR(191) NULL,
  ADD COLUMN `paymentProofSize` INTEGER NULL;
