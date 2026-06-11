ALTER TABLE `contact_messages`
  ADD COLUMN `company_name` VARCHAR(191) NULL AFTER `name`,
  ADD COLUMN `phone_country_code` VARCHAR(32) NULL AFTER `phone`,
  ADD COLUMN `phone_country_name` VARCHAR(191) NULL AFTER `phone_country_code`,
  ADD COLUMN `phone_number` VARCHAR(191) NULL AFTER `phone_country_name`;
