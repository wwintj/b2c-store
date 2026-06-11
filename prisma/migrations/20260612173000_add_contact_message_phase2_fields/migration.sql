SET @schema_name = DATABASE();

SET @company_name_sql = IF(
  EXISTS(
    SELECT 1
    FROM `INFORMATION_SCHEMA`.`COLUMNS`
    WHERE `TABLE_SCHEMA` = @schema_name
      AND `TABLE_NAME` = 'contact_messages'
      AND `COLUMN_NAME` = 'company_name'
  ),
  'SELECT 1',
  'ALTER TABLE `contact_messages` ADD COLUMN `company_name` VARCHAR(191) NULL'
);
PREPARE company_name_stmt FROM @company_name_sql;
EXECUTE company_name_stmt;
DEALLOCATE PREPARE company_name_stmt;

SET @phone_country_code_sql = IF(
  EXISTS(
    SELECT 1
    FROM `INFORMATION_SCHEMA`.`COLUMNS`
    WHERE `TABLE_SCHEMA` = @schema_name
      AND `TABLE_NAME` = 'contact_messages'
      AND `COLUMN_NAME` = 'phone_country_code'
  ),
  'SELECT 1',
  'ALTER TABLE `contact_messages` ADD COLUMN `phone_country_code` VARCHAR(32) NULL'
);
PREPARE phone_country_code_stmt FROM @phone_country_code_sql;
EXECUTE phone_country_code_stmt;
DEALLOCATE PREPARE phone_country_code_stmt;

SET @phone_country_name_sql = IF(
  EXISTS(
    SELECT 1
    FROM `INFORMATION_SCHEMA`.`COLUMNS`
    WHERE `TABLE_SCHEMA` = @schema_name
      AND `TABLE_NAME` = 'contact_messages'
      AND `COLUMN_NAME` = 'phone_country_name'
  ),
  'SELECT 1',
  'ALTER TABLE `contact_messages` ADD COLUMN `phone_country_name` VARCHAR(191) NULL'
);
PREPARE phone_country_name_stmt FROM @phone_country_name_sql;
EXECUTE phone_country_name_stmt;
DEALLOCATE PREPARE phone_country_name_stmt;

SET @phone_number_sql = IF(
  EXISTS(
    SELECT 1
    FROM `INFORMATION_SCHEMA`.`COLUMNS`
    WHERE `TABLE_SCHEMA` = @schema_name
      AND `TABLE_NAME` = 'contact_messages'
      AND `COLUMN_NAME` = 'phone_number'
  ),
  'SELECT 1',
  'ALTER TABLE `contact_messages` ADD COLUMN `phone_number` VARCHAR(191) NULL'
);
PREPARE phone_number_stmt FROM @phone_number_sql;
EXECUTE phone_number_stmt;
DEALLOCATE PREPARE phone_number_stmt;
