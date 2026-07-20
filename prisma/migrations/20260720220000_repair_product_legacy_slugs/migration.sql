-- Keep the legacy products.slug URL in sync with the canonical English translation.
-- Products without an English translation are intentionally left unchanged because
-- there is no safe localized source from which to infer their public URL.

-- Abort before changing data if an English translation has an unusable slug.
CREATE TEMPORARY TABLE `_repair_product_slug_empty_english_guard` (
    `id` TINYINT NOT NULL,
    UNIQUE INDEX `abort_empty_english_product_slug` (`id`)
);
INSERT INTO `_repair_product_slug_empty_english_guard` (`id`) VALUES (1);
INSERT INTO `_repair_product_slug_empty_english_guard` (`id`)
SELECT 1
FROM `product_translations`
WHERE `locale` = 'en' AND (`slug` IS NULL OR TRIM(`slug`) = '')
LIMIT 1;
DROP TEMPORARY TABLE `_repair_product_slug_empty_english_guard`;

-- The unique locale/slug index should already enforce this. Keep an explicit guard
-- so a partially migrated database fails instead of silently corrupting legacy URLs.
CREATE TEMPORARY TABLE `_repair_product_slug_duplicate_english_guard` (
    `id` TINYINT NOT NULL,
    UNIQUE INDEX `abort_duplicate_english_product_slug` (`id`)
);
INSERT INTO `_repair_product_slug_duplicate_english_guard` (`id`) VALUES (1);
INSERT INTO `_repair_product_slug_duplicate_english_guard` (`id`)
SELECT 1
FROM `product_translations`
WHERE `locale` = 'en'
GROUP BY `slug`
HAVING COUNT(*) > 1
LIMIT 1;
DROP TEMPORARY TABLE `_repair_product_slug_duplicate_english_guard`;

-- A product without English content is not staged below. Abort if its legacy slug
-- would block another product's canonical English slug.
CREATE TEMPORARY TABLE `_repair_product_slug_unowned_target_guard` (
    `id` TINYINT NOT NULL,
    UNIQUE INDEX `abort_legacy_slug_blocked_by_product_without_english` (`id`)
);
INSERT INTO `_repair_product_slug_unowned_target_guard` (`id`) VALUES (1);
INSERT INTO `_repair_product_slug_unowned_target_guard` (`id`)
SELECT 1
FROM `product_translations` AS `target_translation`
INNER JOIN `products` AS `blocking_product`
    ON `blocking_product`.`slug` = `target_translation`.`slug`
    AND `blocking_product`.`id` <> `target_translation`.`productId`
LEFT JOIN `product_translations` AS `blocking_english_translation`
    ON `blocking_english_translation`.`productId` = `blocking_product`.`id`
    AND `blocking_english_translation`.`locale` = 'en'
WHERE `target_translation`.`locale` = 'en'
    AND `blocking_english_translation`.`id` IS NULL
LIMIT 1;
DROP TEMPORARY TABLE `_repair_product_slug_unowned_target_guard`;

-- Stage mismatched rows under deterministic unique placeholders. This avoids a
-- transient unique-key failure when two legacy slugs need to swap destinations.
CREATE TEMPORARY TABLE `_repair_product_slug_placeholder_guard` (
    `id` TINYINT NOT NULL,
    UNIQUE INDEX `abort_legacy_slug_repair_placeholder_conflict` (`id`)
);
INSERT INTO `_repair_product_slug_placeholder_guard` (`id`) VALUES (1);
INSERT INTO `_repair_product_slug_placeholder_guard` (`id`)
SELECT 1
FROM `products` AS `target_product`
INNER JOIN `product_translations` AS `target_translation`
    ON `target_translation`.`productId` = `target_product`.`id`
    AND `target_translation`.`locale` = 'en'
INNER JOIN `products` AS `blocking_product`
    ON `blocking_product`.`slug` = CONCAT('legacy-slug-repair-', LEFT(SHA2(`target_product`.`id`, 256), 32))
    AND `blocking_product`.`id` <> `target_product`.`id`
WHERE `target_product`.`slug` <> `target_translation`.`slug`
LIMIT 1;
DROP TEMPORARY TABLE `_repair_product_slug_placeholder_guard`;

START TRANSACTION;

UPDATE `products` AS `product`
INNER JOIN `product_translations` AS `english_translation`
    ON `english_translation`.`productId` = `product`.`id`
    AND `english_translation`.`locale` = 'en'
SET `product`.`slug` = CONCAT('legacy-slug-repair-', LEFT(SHA2(`product`.`id`, 256), 32))
WHERE `product`.`slug` = '' OR `product`.`slug` <> `english_translation`.`slug`;

UPDATE `products` AS `product`
INNER JOIN `product_translations` AS `english_translation`
    ON `english_translation`.`productId` = `product`.`id`
    AND `english_translation`.`locale` = 'en'
SET `product`.`slug` = `english_translation`.`slug`
WHERE `product`.`slug` <> `english_translation`.`slug`;

COMMIT;
