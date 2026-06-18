CREATE TABLE `contact_message_replies` (
  `id` VARCHAR(191) NOT NULL,
  `contact_message_id` VARCHAR(191) NOT NULL,
  `admin_user_id` VARCHAR(191) NULL,
  `to_email` VARCHAR(191) NOT NULL,
  `subject` VARCHAR(191) NOT NULL,
  `body` TEXT NOT NULL,
  `sent_at` DATETIME(3) NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  INDEX `contact_message_replies_contact_message_id_idx`(`contact_message_id`),
  INDEX `contact_message_replies_admin_user_id_idx`(`admin_user_id`),
  INDEX `contact_message_replies_sent_at_idx`(`sent_at`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `contact_message_replies`
  ADD CONSTRAINT `contact_message_replies_contact_message_id_fkey`
  FOREIGN KEY (`contact_message_id`) REFERENCES `contact_messages`(`id`)
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `contact_message_replies`
  ADD CONSTRAINT `contact_message_replies_admin_user_id_fkey`
  FOREIGN KEY (`admin_user_id`) REFERENCES `users`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;
