CREATE TABLE `contact_message_follow_up_notes` (
  `id` VARCHAR(191) NOT NULL,
  `contact_message_id` VARCHAR(191) NOT NULL,
  `content` TEXT NOT NULL,
  `deleted_at` DATETIME(3) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,

  PRIMARY KEY (`id`),
  INDEX `contact_message_follow_up_notes_contact_message_id_idx` (`contact_message_id`),
  INDEX `contact_message_follow_up_notes_deleted_at_idx` (`deleted_at`),
  CONSTRAINT `contact_message_follow_up_notes_contact_message_id_fkey`
    FOREIGN KEY (`contact_message_id`) REFERENCES `contact_messages`(`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
