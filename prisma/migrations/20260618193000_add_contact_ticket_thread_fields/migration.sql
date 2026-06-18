ALTER TABLE `contact_message_replies`
  ADD COLUMN `customer_user_id` VARCHAR(191) NULL,
  ADD COLUMN `sender_type` VARCHAR(191) NOT NULL DEFAULT 'admin',
  ADD COLUMN `read_by_customer_at` DATETIME(3) NULL,
  ADD COLUMN `read_by_admin_at` DATETIME(3) NULL;

UPDATE `contact_message_replies`
SET `read_by_customer_at` = `read_at`
WHERE `read_at` IS NOT NULL;

UPDATE `contact_message_replies`
SET `read_by_admin_at` = `created_at`
WHERE `sender_type` = 'admin';

ALTER TABLE `contact_message_replies`
  ADD INDEX `contact_message_replies_customer_user_id_idx` (`customer_user_id`),
  ADD INDEX `contact_message_replies_sender_type_idx` (`sender_type`),
  ADD INDEX `contact_message_replies_read_by_customer_at_idx` (`read_by_customer_at`),
  ADD INDEX `contact_message_replies_read_by_admin_at_idx` (`read_by_admin_at`);

ALTER TABLE `contact_message_replies`
  ADD CONSTRAINT `contact_message_replies_customer_user_id_fkey`
  FOREIGN KEY (`customer_user_id`) REFERENCES `users` (`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;
