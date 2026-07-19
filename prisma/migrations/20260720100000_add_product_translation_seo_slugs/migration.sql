-- Add per-locale product URL and SEO fields without invalidating existing translations.
ALTER TABLE `product_translations`
    ADD COLUMN `slug` VARCHAR(191) NULL,
    ADD COLUMN `seo_title` VARCHAR(191) NULL,
    ADD COLUMN `meta_description` TEXT NULL,
    ADD COLUMN `focus_keyword` VARCHAR(191) NULL,
    ADD COLUMN `seo_tags` JSON NULL;

-- Preserve every existing product URL before making localized slugs required.
UPDATE `product_translations` AS `translation`
INNER JOIN `products` AS `product` ON `product`.`id` = `translation`.`productId`
SET `translation`.`slug` = `product`.`slug`
WHERE `translation`.`slug` IS NULL OR `translation`.`slug` = '';

ALTER TABLE `product_translations`
    MODIFY COLUMN `slug` VARCHAR(191) NOT NULL;

CREATE UNIQUE INDEX `product_translations_locale_slug_key`
    ON `product_translations`(`locale`, `slug`);
CREATE INDEX `product_translations_slug_idx`
    ON `product_translations`(`slug`);

CREATE TABLE `product_slug_redirects` (
    `id` VARCHAR(191) NOT NULL,
    `product_id` VARCHAR(191) NOT NULL,
    `locale` VARCHAR(191) NOT NULL,
    `old_slug` VARCHAR(191) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `product_slug_redirects_locale_old_slug_key`(`locale`, `old_slug`),
    INDEX `product_slug_redirects_product_id_idx`(`product_id`),
    INDEX `product_slug_redirects_locale_idx`(`locale`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `product_slug_redirects`
    ADD CONSTRAINT `product_slug_redirects_product_id_fkey`
    FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
