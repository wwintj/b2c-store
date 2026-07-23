import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function run() {
  const [page, form, action, provider] = await Promise.all([
    readFile("src/app/admin/content/legal/cookie-consent/page.tsx", "utf8"),
    readFile("src/components/admin/cookie-consent-settings-form.tsx", "utf8"),
    readFile("src/lib/settings/cookie-consent-settings-actions.ts", "utf8"),
    readFile("src/components/storefront/cookie-consent-provider.tsx", "utf8")
  ]);
  assert(page.includes("LegalComplianceSubnav"));
  assert(page.includes("Cookie 同意设置"));
  assert(form.includes("高级自定义政策链接"));
  assert(form.includes("通常无需填写。留空时自动使用站内隐私政策和 Cookie 政策"));
  assert(form.includes("useAdminUnsavedChanges"));
  assert(form.includes("AdminToast"));
  assert(!form.includes("必須"));
  assert(!form.includes("設置"));
  assert(action.includes('requireSuperAdmin("/admin/content/legal/cookie-consent")'));
  assert(provider.includes('localePathFor("/privacy-policy", locale)'));
  assert(provider.includes('localePathFor("/cookie-policy", locale)'));
  console.log("Cookie consent workspace tests passed.");
}

run().catch((error) => { console.error(error); process.exitCode = 1; });
