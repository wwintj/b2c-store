-- CreateTable
CREATE TABLE `blog_categories` (
    `id` VARCHAR(191) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'active',
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `blog_categories_status_idx`(`status`),
    INDEX `blog_categories_sort_order_idx`(`sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AlterTable
ALTER TABLE `blog_posts`
    ADD COLUMN `category_id` VARCHAR(191) NULL,
    ADD COLUMN `sort_order` INTEGER NOT NULL DEFAULT 0;

CREATE INDEX `blog_posts_category_id_idx` ON `blog_posts`(`category_id`);
CREATE INDEX `blog_posts_sort_order_idx` ON `blog_posts`(`sort_order`);

-- CreateTable
CREATE TABLE `blog_post_translations` (
    `id` VARCHAR(191) NOT NULL,
    `post_id` VARCHAR(191) NOT NULL,
    `locale` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `excerpt` TEXT NULL,
    `content` LONGTEXT NOT NULL,
    `seo_title` VARCHAR(191) NULL,
    `focus_keyword` VARCHAR(191) NULL,
    `meta_description` TEXT NULL,
    `og_title` VARCHAR(191) NULL,
    `og_description` TEXT NULL,
    `og_image_url` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `blog_post_translations_post_id_locale_key`(`post_id`, `locale`),
    UNIQUE INDEX `blog_post_translations_locale_slug_key`(`locale`, `slug`),
    INDEX `blog_post_translations_locale_idx`(`locale`),
    INDEX `blog_post_translations_slug_idx`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `blog_category_translations` (
    `id` VARCHAR(191) NOT NULL,
    `category_id` VARCHAR(191) NOT NULL,
    `locale` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `seo_title` VARCHAR(191) NULL,
    `focus_keyword` VARCHAR(191) NULL,
    `meta_description` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `blog_category_translations_category_id_locale_key`(`category_id`, `locale`),
    UNIQUE INDEX `blog_category_translations_locale_slug_key`(`locale`, `slug`),
    INDEX `blog_category_translations_locale_idx`(`locale`),
    INDEX `blog_category_translations_slug_idx`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Preserve existing single-language posts as Chinese translations.
INSERT INTO `blog_post_translations` (
    `id`, `post_id`, `locale`, `title`, `slug`, `excerpt`, `content`,
    `seo_title`, `meta_description`, `created_at`, `updated_at`
)
SELECT
    CONCAT('legacy-', `id`, '-zh'), `id`, 'zh', `title`, `slug`, `excerpt`, `content`,
    `seo_title`, `seo_description`, `created_at`, `updated_at`
FROM `blog_posts`;

-- AddForeignKey
ALTER TABLE `blog_posts` ADD CONSTRAINT `blog_posts_category_id_fkey`
    FOREIGN KEY (`category_id`) REFERENCES `blog_categories`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `blog_post_translations` ADD CONSTRAINT `blog_post_translations_post_id_fkey`
    FOREIGN KEY (`post_id`) REFERENCES `blog_posts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `blog_category_translations` ADD CONSTRAINT `blog_category_translations_category_id_fkey`
    FOREIGN KEY (`category_id`) REFERENCES `blog_categories`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
