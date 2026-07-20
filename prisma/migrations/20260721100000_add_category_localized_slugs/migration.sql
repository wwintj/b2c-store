-- Add per-locale category URLs while preserving all existing public paths.
ALTER TABLE `category_translations`
    ADD COLUMN `slug` VARCHAR(191) NULL;

-- The legacy category slug is globally unique, so this backfill is also unique per locale.
UPDATE `category_translations` AS `translation`
INNER JOIN `categories` AS `category` ON `category`.`id` = `translation`.`categoryId`
SET `translation`.`slug` = `category`.`slug`
WHERE `translation`.`slug` IS NULL OR `translation`.`slug` = '';

ALTER TABLE `category_translations`
    MODIFY COLUMN `slug` VARCHAR(191) NOT NULL;

CREATE UNIQUE INDEX `category_translations_locale_slug_key`
    ON `category_translations`(`locale`, `slug`);
CREATE INDEX `category_translations_slug_idx`
    ON `category_translations`(`slug`);

CREATE TABLE `category_slug_redirects` (
    `id` VARCHAR(191) NOT NULL,
    `category_id` VARCHAR(191) NOT NULL,
    `locale` VARCHAR(191) NOT NULL,
    `old_slug` VARCHAR(191) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `category_slug_redirects_locale_old_slug_key`(`locale`, `old_slug`),
    INDEX `category_slug_redirects_category_id_idx`(`category_id`),
    INDEX `category_slug_redirects_locale_idx`(`locale`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `category_slug_redirects`
    ADD CONSTRAINT `category_slug_redirects_category_id_fkey`
    FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
