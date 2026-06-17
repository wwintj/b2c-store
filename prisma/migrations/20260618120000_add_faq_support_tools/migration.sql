ALTER TABLE `contact_messages`
  ADD COLUMN `category` VARCHAR(191) NULL,
  ADD COLUMN `priority` VARCHAR(191) NOT NULL DEFAULT 'normal',
  ADD COLUMN `handled_at` DATETIME(3) NULL,
  ADD COLUMN `handled_by_id` VARCHAR(191) NULL;

CREATE INDEX `contact_messages_category_idx` ON `contact_messages`(`category`);
CREATE INDEX `contact_messages_priority_idx` ON `contact_messages`(`priority`);

CREATE TABLE `faq_categories` (
  `id` VARCHAR(191) NOT NULL,
  `name` VARCHAR(191) NOT NULL,
  `slug` VARCHAR(191) NOT NULL,
  `description` TEXT NULL,
  `sort_order` INTEGER NOT NULL DEFAULT 0,
  `is_active` BOOLEAN NOT NULL DEFAULT true,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,

  UNIQUE INDEX `faq_categories_slug_key`(`slug`),
  INDEX `faq_categories_is_active_idx`(`is_active`),
  INDEX `faq_categories_sort_order_idx`(`sort_order`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `faq_items` (
  `id` VARCHAR(191) NOT NULL,
  `category_id` VARCHAR(191) NULL,
  `question` VARCHAR(191) NOT NULL,
  `answer` TEXT NOT NULL,
  `sort_order` INTEGER NOT NULL DEFAULT 0,
  `is_published` BOOLEAN NOT NULL DEFAULT false,
  `seo_title` VARCHAR(191) NULL,
  `seo_description` TEXT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,

  INDEX `faq_items_category_id_idx`(`category_id`),
  INDEX `faq_items_is_published_idx`(`is_published`),
  INDEX `faq_items_sort_order_idx`(`sort_order`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `faq_items`
  ADD CONSTRAINT `faq_items_category_id_fkey`
  FOREIGN KEY (`category_id`) REFERENCES `faq_categories`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;
