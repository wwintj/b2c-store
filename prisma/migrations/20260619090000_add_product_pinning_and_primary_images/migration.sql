ALTER TABLE `products`
  ADD COLUMN `isPinned` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `pinnedAt` DATETIME(3) NULL,
  ADD COLUMN `pinnedSort` INTEGER NULL;

CREATE INDEX `products_isPinned_pinnedSort_idx` ON `products`(`isPinned`, `pinnedSort`);

ALTER TABLE `product_images`
  ADD COLUMN `isPrimary` BOOLEAN NOT NULL DEFAULT false;

UPDATE `product_images` pi
INNER JOIN (
  SELECT ranked.`id`
  FROM (
    SELECT
      `id`,
      ROW_NUMBER() OVER (
        PARTITION BY `productId`
        ORDER BY `sortOrder` ASC, `createdAt` ASC, `id` ASC
      ) AS row_num
    FROM `product_images`
  ) ranked
  WHERE ranked.row_num = 1
) primary_images ON primary_images.`id` = pi.`id`
SET pi.`isPrimary` = true;
