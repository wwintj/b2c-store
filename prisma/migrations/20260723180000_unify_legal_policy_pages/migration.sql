-- Unify all fixed legal policies under ContentPage without deleting the legacy setting.
-- This is a data-only migration. All guards run before permanent writes.

CREATE TEMPORARY TABLE `_legal_unification_table_guard` (
  `id` TINYINT NOT NULL,
  UNIQUE INDEX `abort_missing_legal_unification_table` (`id`)
);
INSERT INTO `_legal_unification_table_guard` (`id`) VALUES (1);
INSERT INTO `_legal_unification_table_guard` (`id`)
SELECT 1
WHERE (
  SELECT COUNT(*)
  FROM `information_schema`.`tables`
  WHERE `table_schema` = DATABASE()
    AND `table_name` IN ('system_settings', 'content_pages', 'content_page_translations')
) <> 3;
DROP TEMPORARY TABLE `_legal_unification_table_guard`;

CREATE TEMPORARY TABLE `_legal_unification_duplicate_page_guard` (
  `id` TINYINT NOT NULL,
  UNIQUE INDEX `abort_duplicate_fixed_policy_key` (`id`)
);
INSERT INTO `_legal_unification_duplicate_page_guard` (`id`) VALUES (1);
INSERT INTO `_legal_unification_duplicate_page_guard` (`id`)
SELECT 1
FROM `content_pages`
WHERE `key` IN (
  'privacy-policy', 'cookie-policy', 'terms-of-service',
  'shipping-policy', 'refund-policy', 'payment-policy'
)
GROUP BY `key`
HAVING COUNT(*) > 1
LIMIT 1;
DROP TEMPORARY TABLE `_legal_unification_duplicate_page_guard`;

CREATE TEMPORARY TABLE `_legal_unification_wrong_type_guard` (
  `id` TINYINT NOT NULL,
  UNIQUE INDEX `abort_fixed_policy_key_owned_by_other_type` (`id`)
);
INSERT INTO `_legal_unification_wrong_type_guard` (`id`) VALUES (1);
INSERT INTO `_legal_unification_wrong_type_guard` (`id`)
SELECT 1
FROM `content_pages`
WHERE `key` IN (
  'privacy-policy', 'cookie-policy', 'terms-of-service',
  'shipping-policy', 'refund-policy', 'payment-policy'
)
  AND `type` <> 'policy'
LIMIT 1;
DROP TEMPORARY TABLE `_legal_unification_wrong_type_guard`;

CREATE TEMPORARY TABLE `_legal_unification_duplicate_translation_guard` (
  `id` TINYINT NOT NULL,
  UNIQUE INDEX `abort_duplicate_policy_translation` (`id`)
);
INSERT INTO `_legal_unification_duplicate_translation_guard` (`id`) VALUES (1);
INSERT INTO `_legal_unification_duplicate_translation_guard` (`id`)
SELECT 1
FROM `content_page_translations` AS `translation`
INNER JOIN `content_pages` AS `page` ON `page`.`id` = `translation`.`page_id`
WHERE `page`.`key` IN (
  'privacy-policy', 'cookie-policy', 'terms-of-service',
  'shipping-policy', 'refund-policy', 'payment-policy'
)
GROUP BY `translation`.`page_id`, `translation`.`locale`
HAVING COUNT(*) > 1
LIMIT 1;
DROP TEMPORARY TABLE `_legal_unification_duplicate_translation_guard`;

CREATE TEMPORARY TABLE `_legal_policy_registry` (
  `policy_key` VARCHAR(191)
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci
    NOT NULL,
  `sort_order` INTEGER NOT NULL,
  `titles` JSON NOT NULL,
  `default_content` LONGTEXT NOT NULL,
  `default_description` TEXT NOT NULL,
  PRIMARY KEY (`policy_key`)
);

INSERT INTO `_legal_policy_registry` (`policy_key`, `sort_order`, `titles`, `default_content`, `default_description`) VALUES
('privacy-policy', 10, JSON_OBJECT('zh', '隐私政策', 'en', 'Privacy Policy', 'es', 'Política de privacidad', 'fr', 'Politique de confidentialité', 'ru', 'Политика конфиденциальности', 'ar', 'سياسة الخصوصية'),
'## What information we collect

We may collect contact, account, order, payment-status, device, and usage information needed to operate this website.

## How we use information

We use information to provide services, process orders, answer inquiries, improve the website, prevent abuse, and meet operational requirements.

## Cookies and analytics

Necessary cookies support core functions. Analytics and marketing cookies are used according to the visitor consent settings.

## Data retention and rights

Information is retained only as reasonably necessary. Depending on your location, you may have rights to access, correct, delete, or restrict personal information.

## Contact information

Please use the Contact Us page for privacy questions or requests.',
'How we collect, use, retain, and protect information when you use our website and store.'),
('cookie-policy', 20, JSON_OBJECT('zh', 'Cookie 政策', 'en', 'Cookie Policy', 'es', 'Política de cookies', 'fr', 'Politique relative aux cookies', 'ru', 'Политика использования cookies', 'ar', 'سياسة ملفات تعريف الارتباط'), '',
'How this website uses necessary, analytics, and marketing cookies and how visitors manage consent.'),
('terms-of-service', 30, JSON_OBJECT('zh', '服务条款', 'en', 'Terms of Service', 'es', 'Términos del servicio', 'fr', 'Conditions d’utilisation', 'ru', 'Условия обслуживания', 'ar', 'شروط الخدمة'),
'## Website use

Use this website only for lawful purposes and without interfering with its security or availability.

## Products, orders, and payment

Product information may change. Orders are subject to acceptance, availability, and payment confirmation.

## Account responsibility

You are responsible for protecting your login information and activity under your account.

## Changes and contact

We may update these terms. Please use the Contact Us page if you have questions.',
'General terms for using this website, browsing products, creating accounts, and placing orders.'),
('shipping-policy', 40, JSON_OBJECT('zh', '运输政策', 'en', 'Shipping Policy', 'es', 'Política de envíos', 'fr', 'Politique de livraison', 'ru', 'Политика доставки', 'ar', 'سياسة الشحن'),
'## Order processing

Processing time may vary by product availability, order volume, destination, and payment review.

## Shipping methods and regions

Available methods depend on the destination, product type, carrier limitations, and local requirements.

## Tracking and delays

Tracking is provided when available. Customs, carriers, weather, or incorrect addresses may cause delays.

## Contact support

Please use the Contact Us page for shipping questions.',
'General information about order processing, shipping options, tracking, and delivery issues.'),
('refund-policy', 50, JSON_OBJECT('zh', '退款政策', 'en', 'Refund Policy', 'es', 'Política de reembolsos', 'fr', 'Politique de remboursement', 'ru', 'Политика возврата', 'ar', 'سياسة الاسترداد'),
'## Eligibility

Return and refund eligibility depends on product type, order status, payment status, item condition, and request reason.

## Non-returnable items

Customized, used, damaged, digital, completed service, clearance, hygiene, safety, or legally restricted items may not be returnable.

## Request and review

Contact us with your order number and supporting details. Approval follows review and, when required, inspection.

## Refund timing

Approved refunds are processed through an appropriate method and timing varies by provider.',
'General guidance about return and refund requests, eligibility, review, and timing.'),
('payment-policy', 60, JSON_OBJECT('zh', '支付政策', 'en', 'Payment Policy', 'es', 'Política de pagos', 'fr', 'Politique de paiement', 'ru', 'Политика оплаты', 'ar', 'سياسة الدفع'),
'## Payment methods

Available payment methods vary by country, currency, order type, and store configuration.

## Confirmation and pending payments

Orders may require payment confirmation. Failed, expired, or pending payments may delay processing.

## Currency and security

Bank or provider conversion fees may apply. Do not send sensitive card information through email or contact forms.

## Contact support

Please use the Contact Us page for payment questions.',
'General payment terms, payment confirmation, manual payment handling, currency, and security notes.');

CREATE TEMPORARY TABLE `_legal_locale_defaults` (
  `locale` VARCHAR(191)
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci
    NOT NULL,
  `cookie_content` LONGTEXT NOT NULL,
  PRIMARY KEY (`locale`)
);

INSERT INTO `_legal_locale_defaults` (`locale`, `cookie_content`) VALUES
('en', '## What Are Cookies

Cookies are small text files stored on your device when you visit a website. They help websites remember information and support common features.

## How We Use Cookies

We use cookies to keep this website secure, remember preferences, support login and cart features, understand site usage, and improve content.

## Necessary Cookies

Necessary cookies are required for core website functions such as security, language preferences, account sessions, checkout, and cart behavior. These cookies are always active.

## Analytics Cookies

Analytics cookies help us understand how visitors use the website. Analytics cookies are only used after you give consent.

## Marketing Cookies

Marketing cookies may be used for advertising, remarketing, or campaign measurement when enabled and consented to.

## Managing Your Cookie Preferences

You can manage your cookie preferences through the cookie banner or the Cookie preferences link in the footer.

## Changes to This Policy

We may update this Cookie Policy from time to time. The latest version will be posted on this page.

## Contact Us

If you have questions about cookies on this website, please contact us through the contact methods provided on this website.'),
('zh', '## 什么是 Cookie

Cookie 是您访问网站时存储在设备上的小型文本文件，用于帮助网站记住信息并支持常用功能。

## 我们如何使用 Cookie

我们使用 Cookie 来保障网站安全、记住偏好、支持登录和购物车功能、了解网站使用情况并改进内容。

## 必要 Cookie

必要 Cookie 用于安全、语言偏好、账户会话、结账和购物车等核心功能，始终启用。

## 分析 Cookie

分析 Cookie 帮助我们了解访客如何使用网站。分析 Cookie 仅会在您同意后使用。

## 营销 Cookie

营销 Cookie 可能用于广告、再营销或活动效果衡量，仅在启用并获得同意后使用。

## 管理 Cookie 偏好

您可以通过 Cookie Banner 或页脚中的 Cookie 偏好入口管理您的 Cookie 设置。

## 政策变更

我们可能会不时更新本 Cookie 政策。最新版本会发布在本页面。

## 联系我们

如果您对本网站 Cookie 使用有任何问题，请通过本网站提供的联系方式与我们联系。'),
('es', '## Qué son las cookies

Las cookies son pequeños archivos de texto almacenados en tu dispositivo cuando visitas un sitio web.

## Cómo usamos las cookies

Usamos cookies para mantener el sitio seguro, recordar preferencias, admitir inicio de sesión y carrito, entender el uso del sitio y mejorar el contenido.

## Cookies necesarias

Las cookies necesarias son imprescindibles para funciones esenciales como seguridad, idioma, sesión, checkout y carrito. Siempre están activas.

## Cookies de analítica

Las cookies de analítica nos ayudan a entender cómo se usa el sitio. Solo se usan después de que des tu consentimiento.

## Cookies de marketing

Las cookies de marketing pueden usarse para publicidad, remarketing o medición de campañas cuando estén habilitadas y consentidas.

## Gestionar tus preferencias

Puedes gestionar tus preferencias desde el banner de cookies o el enlace de preferencias en el footer.

## Cambios en esta política

Podemos actualizar esta política ocasionalmente. La versión más reciente estará en esta página.

## Contacto

Si tienes preguntas sobre las cookies de este sitio, contáctanos mediante los canales disponibles.'),
('fr', '## Que sont les cookies

Les cookies sont de petits fichiers texte stockés sur votre appareil lorsque vous visitez un site web.

## Comment nous utilisons les cookies

Nous utilisons des cookies pour sécuriser le site, mémoriser les préférences, prendre en charge la connexion et le panier, comprendre l’utilisation du site et améliorer le contenu.

## Cookies nécessaires

Les cookies nécessaires sont requis pour les fonctions essentielles comme la sécurité, la langue, les sessions, le paiement et le panier. Ils sont toujours actifs.

## Cookies d’analyse

Les cookies d’analyse nous aident à comprendre l’utilisation du site. Ils ne sont utilisés qu’après votre consentement.

## Cookies marketing

Les cookies marketing peuvent être utilisés pour la publicité, le remarketing ou la mesure des campagnes lorsqu’ils sont activés et acceptés.

## Gérer vos préférences

Vous pouvez gérer vos préférences via la bannière de cookies ou le lien Cookie preferences dans le footer.

## Modifications de cette politique

Cette politique peut être mise à jour de temps à autre. La dernière version sera publiée sur cette page.

## Nous contacter

Pour toute question sur les cookies de ce site, utilisez les moyens de contact indiqués sur le site.'),
('ru', '## Что такое cookies

Cookies — это небольшие текстовые файлы, которые сохраняются на вашем устройстве при посещении сайта.

## Как мы используем cookies

Мы используем cookies для безопасности сайта, запоминания настроек, поддержки входа и корзины, анализа использования сайта и улучшения контента.

## Необходимые cookies

Необходимые cookies требуются для основных функций: безопасности, языка, сессий, оформления заказа и корзины. Они всегда активны.

## Аналитические cookies

Аналитические cookies помогают понять, как посетители используют сайт. Они используются только после вашего согласия.

## Маркетинговые cookies

Маркетинговые cookies могут использоваться для рекламы, ремаркетинга или измерения кампаний, если они включены и вы дали согласие.

## Управление настройками cookies

Вы можете управлять настройками через баннер cookies или ссылку Cookie preferences в футере.

## Изменения этой политики

Мы можем периодически обновлять эту политику. Последняя версия будет опубликована на этой странице.

## Контакты

Если у вас есть вопросы о cookies на этом сайте, свяжитесь с нами через указанные на сайте способы связи.'),
('ar', '## ما هي ملفات تعريف الارتباط

ملفات تعريف الارتباط هي ملفات نصية صغيرة تُخزن على جهازك عند زيارة موقع إلكتروني.

## كيف نستخدم ملفات تعريف الارتباط

نستخدم ملفات تعريف الارتباط للحفاظ على أمان الموقع وتذكر التفضيلات ودعم تسجيل الدخول وسلة التسوق وفهم استخدام الموقع وتحسين المحتوى.

## ملفات تعريف الارتباط الضرورية

الملفات الضرورية مطلوبة لوظائف الموقع الأساسية مثل الأمان واللغة والجلسات والدفع وسلة التسوق. وهي مفعلة دائمًا.

## ملفات التحليلات

تساعدنا ملفات التحليلات على فهم كيفية استخدام الزوار للموقع. ولا تُستخدم إلا بعد موافقتك.

## ملفات التسويق

قد تُستخدم ملفات التسويق للإعلانات أو إعادة التسويق أو قياس الحملات عند تفعيلها والموافقة عليها.

## إدارة تفضيلات ملفات تعريف الارتباط

يمكنك إدارة تفضيلاتك من خلال لافتة ملفات تعريف الارتباط أو رابط Cookie preferences في تذييل الموقع.

## تغييرات هذه السياسة

قد نقوم بتحديث هذه السياسة من وقت لآخر. سيتم نشر أحدث نسخة في هذه الصفحة.

## تواصل معنا

إذا كانت لديك أسئلة حول ملفات تعريف الارتباط في هذا الموقع، يرجى التواصل معنا عبر وسائل الاتصال المتاحة.');

CREATE TEMPORARY TABLE `_legal_unification_final_guard` (
  `id` TINYINT NOT NULL,
  UNIQUE INDEX `abort_incomplete_legal_unification` (`id`)
);
INSERT INTO `_legal_unification_final_guard` (`id`) VALUES (1);

START TRANSACTION;

INSERT INTO `system_settings` (`id`, `key`, `value`, `description`, `createdAt`, `updatedAt`)
SELECT
  CONCAT('migration_', LEFT(SHA2('legal_pages_settings_backup_before_content_page_migration', 256), 32)),
  'legal_pages_settings_backup_before_content_page_migration',
  `legacy`.`value`,
  'Immutable backup of legal_pages_settings before ContentPage legal unification.',
  CURRENT_TIMESTAMP(3),
  CURRENT_TIMESTAMP(3)
FROM `system_settings` AS `legacy`
WHERE `legacy`.`key` = 'legal_pages_settings'
  AND NOT EXISTS (
    SELECT 1 FROM `system_settings` WHERE `key` = 'legal_pages_settings_backup_before_content_page_migration'
  );

INSERT INTO `system_settings` (`id`, `key`, `value`, `description`, `createdAt`, `updatedAt`)
SELECT
  CONCAT('migration_', LEFT(SHA2('content_policy_pages_backup_before_legal_unification', 256), 32)),
  'content_policy_pages_backup_before_legal_unification',
  JSON_OBJECT(
    'capturedAt', DATE_FORMAT(UTC_TIMESTAMP(3), '%Y-%m-%dT%H:%i:%s.%fZ'),
    'pages', COALESCE((
      SELECT JSON_ARRAYAGG(JSON_OBJECT(
        'id', `page`.`id`,
        'key', `page`.`key`,
        'type', `page`.`type`,
        'status', `page`.`status`,
        'sortOrder', `page`.`sortOrder`,
        'updatedAt', `page`.`updated_at`,
        'translations', COALESCE((
          SELECT JSON_ARRAYAGG(JSON_OBJECT(
            'id', `translation`.`id`,
            'locale', `translation`.`locale`,
            'title', `translation`.`title`,
            'slug', `translation`.`slug`,
            'content', `translation`.`content`,
            'seoTitle', `translation`.`seo_title`,
            'focusKeyword', `translation`.`focus_keyword`,
            'metaDescription', `translation`.`meta_description`,
            'ogTitle', `translation`.`og_title`,
            'ogDescription', `translation`.`og_description`,
            'ogImageUrl', `translation`.`og_image_url`,
            'updatedAt', `translation`.`updated_at`
          ))
          FROM `content_page_translations` AS `translation`
          WHERE `translation`.`page_id` = `page`.`id`
        ), JSON_ARRAY())
      ))
      FROM `content_pages` AS `page`
      WHERE `page`.`key` IN ('privacy-policy', 'cookie-policy')
    ), JSON_ARRAY())
  ),
  'Immutable snapshot of Privacy/Cookie ContentPage rows before legal unification.',
  CURRENT_TIMESTAMP(3),
  CURRENT_TIMESTAMP(3)
WHERE NOT EXISTS (
  SELECT 1 FROM `system_settings` WHERE `key` = 'content_policy_pages_backup_before_legal_unification'
);

INSERT INTO `content_pages` (`id`, `type`, `key`, `status`, `sortOrder`, `created_at`, `updated_at`)
SELECT
  CONCAT('policy_', LEFT(SHA2(`registry`.`policy_key`, 256), 32)),
  'policy',
  `registry`.`policy_key`,
  CASE
    WHEN `registry`.`policy_key` IN ('privacy-policy', 'cookie-policy') AND `legacy`.`value` IS NOT NULL THEN
      CASE
        WHEN COALESCE(JSON_UNQUOTE(JSON_EXTRACT(`legacy`.`value`, '$.enabled')), 'true') = 'true'
          AND COALESCE(JSON_UNQUOTE(JSON_EXTRACT(
            `legacy`.`value`,
            IF(`registry`.`policy_key` = 'privacy-policy', '$.privacyPolicy.enabled', '$.cookiePolicy.enabled')
          )), 'true') = 'true'
        THEN 'published' ELSE 'draft'
      END
    ELSE 'published'
  END,
  `registry`.`sort_order`,
  CURRENT_TIMESTAMP(3),
  CURRENT_TIMESTAMP(3)
FROM `_legal_policy_registry` AS `registry`
LEFT JOIN `system_settings` AS `legacy` ON `legacy`.`key` = 'legal_pages_settings'
WHERE NOT EXISTS (
  SELECT 1
  FROM `content_pages` AS `existing`
  WHERE `existing`.`key` COLLATE utf8mb4_unicode_ci =
    `registry`.`policy_key` COLLATE utf8mb4_unicode_ci
);

UPDATE `content_pages` AS `page`
INNER JOIN `_legal_policy_registry` AS `registry` ON
  `registry`.`policy_key` COLLATE utf8mb4_unicode_ci =
  `page`.`key` COLLATE utf8mb4_unicode_ci
SET `page`.`sortOrder` = `registry`.`sort_order`;

UPDATE `content_pages` AS `page`
INNER JOIN `system_settings` AS `legacy` ON `legacy`.`key` = 'legal_pages_settings'
SET `page`.`status` = CASE
  WHEN COALESCE(JSON_UNQUOTE(JSON_EXTRACT(`legacy`.`value`, '$.enabled')), 'true') = 'true'
    AND COALESCE(JSON_UNQUOTE(JSON_EXTRACT(
      `legacy`.`value`,
      IF(`page`.`key` = 'privacy-policy', '$.privacyPolicy.enabled', '$.cookiePolicy.enabled')
    )), 'true') = 'true'
  THEN 'published' ELSE 'draft'
END
WHERE `page`.`key` IN ('privacy-policy', 'cookie-policy');

INSERT INTO `content_page_translations` (
  `id`, `page_id`, `locale`, `title`, `slug`, `content`,
  `seo_title`, `focus_keyword`, `meta_description`, `og_title`, `og_description`, `og_image_url`,
  `created_at`, `updated_at`
)
SELECT
  CONCAT('policy_tr_', LEFT(SHA2(CONCAT(`page`.`id`, ':', `locale_default`.`locale`), 256), 32)),
  `page`.`id`,
  `locale_default`.`locale`,
  JSON_UNQUOTE(JSON_EXTRACT(`registry`.`titles`, CONCAT('$.', `locale_default`.`locale`))),
  `registry`.`policy_key`,
  CASE WHEN `registry`.`policy_key` = 'cookie-policy' THEN `locale_default`.`cookie_content` ELSE `registry`.`default_content` END,
  JSON_UNQUOTE(JSON_EXTRACT(`registry`.`titles`, CONCAT('$.', `locale_default`.`locale`))),
  JSON_UNQUOTE(JSON_EXTRACT(`registry`.`titles`, CONCAT('$.', `locale_default`.`locale`))),
  `registry`.`default_description`,
  JSON_UNQUOTE(JSON_EXTRACT(`registry`.`titles`, CONCAT('$.', `locale_default`.`locale`))),
  `registry`.`default_description`,
  NULL,
  CURRENT_TIMESTAMP(3),
  CURRENT_TIMESTAMP(3)
FROM `_legal_policy_registry` AS `registry`
INNER JOIN `content_pages` AS `page` ON
  `page`.`key` COLLATE utf8mb4_unicode_ci =
  `registry`.`policy_key` COLLATE utf8mb4_unicode_ci
  AND `page`.`type` = 'policy'
CROSS JOIN `_legal_locale_defaults` AS `locale_default`
WHERE NOT EXISTS (
  SELECT 1
  FROM `content_page_translations` AS `existing`
  WHERE `existing`.`page_id` = `page`.`id`
    AND `existing`.`locale` COLLATE utf8mb4_unicode_ci =
      `locale_default`.`locale` COLLATE utf8mb4_unicode_ci
);

UPDATE `content_page_translations` AS `translation`
INNER JOIN `content_pages` AS `page` ON `page`.`id` = `translation`.`page_id`
INNER JOIN `_legal_policy_registry` AS `registry` ON
  `registry`.`policy_key` COLLATE utf8mb4_unicode_ci =
  `page`.`key` COLLATE utf8mb4_unicode_ci
SET
  `translation`.`slug` = `registry`.`policy_key`,
  `translation`.`updated_at` = CURRENT_TIMESTAMP(3);

UPDATE `content_page_translations` AS `translation`
INNER JOIN `content_pages` AS `page` ON `page`.`id` = `translation`.`page_id`
INNER JOIN `system_settings` AS `legacy` ON `legacy`.`key` = 'legal_pages_settings'
SET
  `translation`.`title` = COALESCE(NULLIF(TRIM(JSON_UNQUOTE(JSON_EXTRACT(
    `legacy`.`value`,
    CONCAT(IF(`page`.`key` = 'privacy-policy', '$.privacyPolicy.titles.', '$.cookiePolicy.titles.'), `translation`.`locale`)
  ))), ''), `translation`.`title`),
  `translation`.`content` = COALESCE(NULLIF(TRIM(JSON_UNQUOTE(JSON_EXTRACT(
    `legacy`.`value`,
    CONCAT(IF(`page`.`key` = 'privacy-policy', '$.privacyPolicy.content.', '$.cookiePolicy.content.'), `translation`.`locale`)
  ))), ''), `translation`.`content`),
  `translation`.`updated_at` = CURRENT_TIMESTAMP(3)
WHERE `page`.`key` IN ('privacy-policy', 'cookie-policy');

UPDATE `content_page_translations` AS `translation`
INNER JOIN `content_pages` AS `page` ON `page`.`id` = `translation`.`page_id`
INNER JOIN `_legal_policy_registry` AS `registry` ON
  `registry`.`policy_key` COLLATE utf8mb4_unicode_ci =
  `page`.`key` COLLATE utf8mb4_unicode_ci
SET
  `translation`.`seo_title` = COALESCE(NULLIF(TRIM(`translation`.`seo_title`), ''), `translation`.`title`),
  `translation`.`focus_keyword` = COALESCE(NULLIF(TRIM(`translation`.`focus_keyword`), ''), `translation`.`title`),
  `translation`.`meta_description` = COALESCE(NULLIF(TRIM(`translation`.`meta_description`), ''), `registry`.`default_description`),
  `translation`.`og_title` = COALESCE(NULLIF(TRIM(`translation`.`og_title`), ''), `translation`.`title`),
  `translation`.`og_description` = COALESCE(NULLIF(TRIM(`translation`.`og_description`), ''), `registry`.`default_description`),
  `translation`.`updated_at` = CURRENT_TIMESTAMP(3);

INSERT INTO `_legal_unification_final_guard` (`id`)
SELECT 1
WHERE (
  SELECT COUNT(*) FROM `content_pages`
  WHERE `type` = 'policy'
    AND `key` IN (
      'privacy-policy', 'cookie-policy', 'terms-of-service',
      'shipping-policy', 'refund-policy', 'payment-policy'
    )
) <> 6;

INSERT INTO `_legal_unification_final_guard` (`id`)
SELECT 1
WHERE (
  SELECT COUNT(*)
  FROM `content_page_translations` AS `translation`
  INNER JOIN `content_pages` AS `page` ON `page`.`id` = `translation`.`page_id`
  WHERE `page`.`type` = 'policy'
    AND `page`.`key` IN (
      'privacy-policy', 'cookie-policy', 'terms-of-service',
      'shipping-policy', 'refund-policy', 'payment-policy'
    )
    AND `translation`.`locale` IN ('zh', 'en', 'es', 'fr', 'ru', 'ar')
) <> 36;

COMMIT;

DROP TEMPORARY TABLE `_legal_unification_final_guard`;
DROP TEMPORARY TABLE `_legal_locale_defaults`;
DROP TEMPORARY TABLE `_legal_policy_registry`;
