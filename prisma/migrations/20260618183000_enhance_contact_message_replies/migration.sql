ALTER TABLE `contact_messages`
  ADD COLUMN `user_id` VARCHAR(191) NULL;

ALTER TABLE `contact_messages`
  ADD INDEX `contact_messages_user_id_idx`(`user_id`);

ALTER TABLE `contact_messages`
  ADD CONSTRAINT `contact_messages_user_id_fkey`
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `contact_message_replies`
  ADD COLUMN `to_user_id` VARCHAR(191) NULL,
  ADD COLUMN `is_internal` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `sent_by_email` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `email_sent_at` DATETIME(3) NULL,
  ADD COLUMN `read_at` DATETIME(3) NULL,
  ADD COLUMN `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);

ALTER TABLE `contact_message_replies`
  ADD INDEX `contact_message_replies_to_user_id_idx`(`to_user_id`),
  ADD INDEX `contact_message_replies_read_at_idx`(`read_at`);

ALTER TABLE `contact_message_replies`
  ADD CONSTRAINT `contact_message_replies_to_user_id_fkey`
  FOREIGN KEY (`to_user_id`) REFERENCES `users`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;
