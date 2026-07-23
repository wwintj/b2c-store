import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

function countMatches(source: string, pattern: RegExp) {
  return Array.from(source.matchAll(pattern)).length;
}

async function run() {
  const source = await readFile("prisma/migrations/20260723180000_unify_legal_policy_pages/migration.sql", "utf8");
  for (const table of ["system_settings", "content_pages", "content_page_translations"]) assert(source.includes(table));
  for (const marker of [
    "_legal_unification_table_guard",
    "_legal_unification_duplicate_page_guard",
    "_legal_unification_wrong_type_guard",
    "_legal_unification_duplicate_translation_guard",
    "_legal_unification_final_guard",
    "legal_pages_settings_backup_before_content_page_migration",
    "content_policy_pages_backup_before_legal_unification",
    "cookie-policy",
    "$.privacyPolicy.content.",
    "$.cookiePolicy.content.",
    "('zh'", "('en'", "('es'", "('fr'", "('ru'", "('ar'",
    "START TRANSACTION", "COMMIT"
  ]) assert(source.includes(marker), `migration must include ${marker}`);

  assert.match(
    source,
    /CREATE TEMPORARY TABLE `_legal_policy_registry` \([\s\S]*?`policy_key` VARCHAR\(191\)\s+CHARACTER SET utf8mb4\s+COLLATE utf8mb4_unicode_ci\s+NOT NULL,/
  );
  assert.match(
    source,
    /CREATE TEMPORARY TABLE `_legal_locale_defaults` \([\s\S]*?`locale` VARCHAR\(191\)\s+CHARACTER SET utf8mb4\s+COLLATE utf8mb4_unicode_ci\s+NOT NULL,/
  );

  const existingKeyComparison = /`existing`\.`key`\s+COLLATE utf8mb4_unicode_ci\s*=\s*`registry`\.`policy_key`\s+COLLATE utf8mb4_unicode_ci/g;
  const registryPageComparison = /`registry`\.`policy_key`\s+COLLATE utf8mb4_unicode_ci\s*=\s*`page`\.`key`\s+COLLATE utf8mb4_unicode_ci/g;
  const pageRegistryComparison = /`page`\.`key`\s+COLLATE utf8mb4_unicode_ci\s*=\s*`registry`\.`policy_key`\s+COLLATE utf8mb4_unicode_ci/g;
  const existingLocaleComparison = /`existing`\.`locale`\s+COLLATE utf8mb4_unicode_ci\s*=\s*`locale_default`\.`locale`\s+COLLATE utf8mb4_unicode_ci/g;

  assert.equal(countMatches(source, existingKeyComparison), 1, "existing key comparison must normalize both collations");
  assert.equal(countMatches(source, registryPageComparison), 3, "all registry-to-page joins must normalize both collations");
  assert.equal(countMatches(source, pageRegistryComparison), 1, "page-to-registry join must normalize both collations");
  assert.equal(countMatches(source, existingLocaleComparison), 1, "locale comparison must normalize both collations");

  for (const unsafeComparison of [
    /`existing`\.`key`\s*=\s*`registry`\.`policy_key`/,
    /`registry`\.`policy_key`\s*=\s*`page`\.`key`/,
    /`page`\.`key`\s*=\s*`registry`\.`policy_key`/,
    /`existing`\.`locale`\s*=\s*`locale_default`\.`locale`/
  ]) assert(!unsafeComparison.test(source), `migration contains an uncollated comparison: ${unsafeComparison}`);

  assert.match(source, /\) <> 6;/, "migration must retain the six-page final guard");
  assert.match(source, /\) <> 36;/, "migration must retain the 36-translation final guard");
  assert(!source.match(/DELETE\s+FROM\s+`system_settings`/i));
  assert(!source.match(/DROP\s+TABLE\s+`?(system_settings|content_pages|content_page_translations)/i));
  console.log("Legal page migration contract tests passed (source contract only; no MySQL execution). ");
}

run().catch((error) => { console.error(error); process.exitCode = 1; });
