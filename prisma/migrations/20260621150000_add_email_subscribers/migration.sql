-- CreateTable
CREATE TABLE `email_subscribers` (
    `id` VARCHAR(191) NOT NULL,
    `email` VARCHAR(320) NOT NULL,
    `normalized_email` VARCHAR(320) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'confirmed',
    `locale` VARCHAR(191) NULL,
    `source` VARCHAR(191) NULL,
    `source_path` VARCHAR(500) NULL,
    `source_post_id` VARCHAR(191) NULL,
    `user_id` VARCHAR(191) NULL,
    `confirm_token` VARCHAR(191) NULL,
    `confirmed_at` DATETIME(3) NULL,
    `unsubscribe_token` VARCHAR(191) NOT NULL,
    `unsubscribed_at` DATETIME(3) NULL,
    `last_sent_at` DATETIME(3) NULL,
    `ip_address` VARCHAR(191) NULL,
    `user_agent` VARCHAR(500) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `email_subscribers_normalized_email_key`(`normalized_email`),
    UNIQUE INDEX `email_subscribers_unsubscribe_token_key`(`unsubscribe_token`),
    INDEX `email_subscribers_status_idx`(`status`),
    INDEX `email_subscribers_locale_idx`(`locale`),
    INDEX `email_subscribers_source_idx`(`source`),
    INDEX `email_subscribers_user_id_idx`(`user_id`),
    INDEX `email_subscribers_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `email_subscribers` ADD CONSTRAINT `email_subscribers_user_id_fkey`
    FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
