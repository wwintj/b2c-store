import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function run() {
  const source = await readFile("prisma/migrations/20260723180000_unify_legal_policy_pages/migration.sql", "utf8");
  for (const table of ["system_settings", "content_pages", "content_page_translations"]) assert(source.includes(table));
  for (const marker of [
    "_legal_unification_table_guard",
    "_legal_unification_duplicate_page_guard",
    "_legal_unification_duplicate_translation_guard",
    "legal_pages_settings_backup_before_content_page_migration",
    "content_policy_pages_backup_before_legal_unification",
    "cookie-policy",
    "$.privacyPolicy.content.",
    "$.cookiePolicy.content.",
    "('zh'", "('en'", "('es'", "('fr'", "('ru'", "('ar'",
    "START TRANSACTION", "COMMIT"
  ]) assert(source.includes(marker), `migration must include ${marker}`);
  assert(!source.match(/DELETE\s+FROM\s+`system_settings`/i));
  assert(!source.match(/DROP\s+TABLE\s+`?(system_settings|content_pages|content_page_translations)/i));
  console.log("Legal page migration contract tests passed (source contract only; no MySQL execution). ");
}

run().catch((error) => { console.error(error); process.exitCode = 1; });
