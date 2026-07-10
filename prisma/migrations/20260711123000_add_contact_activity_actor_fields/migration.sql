ALTER TABLE `contact_message_activities`
  ADD COLUMN `actor_user_id` VARCHAR(191) NULL,
  ADD COLUMN `actor_name` VARCHAR(191) NULL,
  ADD COLUMN `actor_email` VARCHAR(191) NULL;

CREATE INDEX `contact_message_activities_actor_user_id_idx` ON `contact_message_activities`(`actor_user_id`);
