ALTER TABLE `login_attempts`
  ADD COLUMN `user_id` VARCHAR(191) NULL,
  ADD COLUMN `role` VARCHAR(191) NULL,
  ADD COLUMN `path` VARCHAR(191) NULL;

CREATE INDEX `login_attempts_user_id_idx` ON `login_attempts`(`user_id`);
