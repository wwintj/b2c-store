ALTER TABLE `users`
  ADD COLUMN `auth_version` INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN `password_changed_at` DATETIME(3) NULL;

CREATE INDEX `users_role_status_idx` ON `users`(`role`, `status`);
