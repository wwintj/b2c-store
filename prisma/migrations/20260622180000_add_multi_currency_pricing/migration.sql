ALTER TABLE `orders`
  ADD COLUMN `baseCurrency` VARCHAR(191) NOT NULL DEFAULT 'USD',
  ADD COLUMN `exchangeRate` DECIMAL(18, 8) NULL;

ALTER TABLE `order_items`
  ADD COLUMN `currency` VARCHAR(191) NOT NULL DEFAULT 'USD',
  ADD COLUMN `baseCurrency` VARCHAR(191) NOT NULL DEFAULT 'USD',
  ADD COLUMN `baseUnitPrice` DECIMAL(10, 2) NULL,
  ADD COLUMN `baseTotalPrice` DECIMAL(10, 2) NULL,
  ADD COLUMN `exchangeRate` DECIMAL(18, 8) NULL,
  ADD COLUMN `priceSource` VARCHAR(191) NULL DEFAULT 'base';

UPDATE `orders` SET `baseCurrency` = 'USD', `exchangeRate` = CASE WHEN `currency` = 'USD' THEN 1 ELSE NULL END;
UPDATE `order_items` oi
JOIN `orders` o ON o.`id` = oi.`orderId`
SET oi.`currency` = COALESCE(o.`currency`, 'USD'),
    oi.`baseCurrency` = 'USD',
    oi.`baseUnitPrice` = CASE WHEN COALESCE(o.`currency`, 'USD') = 'USD' THEN oi.`unitPrice` ELSE NULL END,
    oi.`baseTotalPrice` = CASE WHEN COALESCE(o.`currency`, 'USD') = 'USD' THEN oi.`totalPrice` ELSE NULL END,
    oi.`exchangeRate` = CASE WHEN COALESCE(o.`currency`, 'USD') = 'USD' THEN 1 ELSE NULL END,
    oi.`priceSource` = 'base';
