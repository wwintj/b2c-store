CREATE TABLE `faq_category_translations` (
  `id` VARCHAR(191) NOT NULL,
  `category_id` VARCHAR(191) NOT NULL,
  `locale` VARCHAR(191) NOT NULL,
  `name` VARCHAR(191) NOT NULL,
  `description` TEXT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,

  UNIQUE INDEX `faq_category_translations_category_id_locale_key`(`category_id`, `locale`),
  INDEX `faq_category_translations_locale_idx`(`locale`),
  INDEX `faq_category_translations_category_id_idx`(`category_id`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `faq_item_translations` (
  `id` VARCHAR(191) NOT NULL,
  `faq_item_id` VARCHAR(191) NOT NULL,
  `locale` VARCHAR(191) NOT NULL,
  `question` VARCHAR(300) NOT NULL,
  `answer` LONGTEXT NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,

  UNIQUE INDEX `faq_item_translations_faq_item_id_locale_key`(`faq_item_id`, `locale`),
  INDEX `faq_item_translations_locale_idx`(`locale`),
  INDEX `faq_item_translations_faq_item_id_idx`(`faq_item_id`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `faq_category_translations`
  ADD CONSTRAINT `faq_category_translations_category_id_fkey`
  FOREIGN KEY (`category_id`) REFERENCES `faq_categories`(`id`)
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `faq_item_translations`
  ADD CONSTRAINT `faq_item_translations_faq_item_id_fkey`
  FOREIGN KEY (`faq_item_id`) REFERENCES `faq_items`(`id`)
  ON DELETE CASCADE ON UPDATE CASCADE;
