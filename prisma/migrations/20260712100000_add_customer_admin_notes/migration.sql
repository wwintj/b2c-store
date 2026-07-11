CREATE TABLE `customer_admin_notes` (
  `id` VARCHAR(191) NOT NULL,
  `customer_email` VARCHAR(191) NOT NULL,
  `content` TEXT NOT NULL,
  `actor_user_id` VARCHAR(191) NULL,
  `actor_name` VARCHAR(191) NULL,
  `actor_email` VARCHAR(191) NULL,
  `deleted_at` DATETIME(3) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,

  PRIMARY KEY (`id`),
  INDEX `customer_admin_notes_customer_email_idx` (`customer_email`),
  INDEX `customer_admin_notes_deleted_at_idx` (`deleted_at`),
  INDEX `customer_admin_notes_created_at_idx` (`created_at`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
