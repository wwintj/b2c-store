CREATE TABLE `contact_message_activities` (
  `id` VARCHAR(191) NOT NULL,
  `contact_message_id` VARCHAR(191) NOT NULL,
  `type` VARCHAR(191) NOT NULL,
  `title` VARCHAR(191) NOT NULL,
  `description` TEXT NULL,
  `from_value` VARCHAR(191) NULL,
  `to_value` VARCHAR(191) NULL,
  `metadata` JSON NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE INDEX `contact_message_activities_contact_message_id_idx` ON `contact_message_activities`(`contact_message_id`);
CREATE INDEX `contact_message_activities_type_idx` ON `contact_message_activities`(`type`);
CREATE INDEX `contact_message_activities_created_at_idx` ON `contact_message_activities`(`created_at`);

ALTER TABLE `contact_message_activities`
  ADD CONSTRAINT `contact_message_activities_contact_message_id_fkey`
  FOREIGN KEY (`contact_message_id`) REFERENCES `contact_messages`(`id`)
  ON DELETE CASCADE ON UPDATE CASCADE;
