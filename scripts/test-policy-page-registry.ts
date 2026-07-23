import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function run() {
  const source = await readFile("src/lib/content/policies.ts", "utf8");
  const expected = [
    "privacy-policy", "cookie-policy", "terms-of-service",
    "shipping-policy", "refund-policy", "payment-policy"
  ];
  const registry = source.slice(source.indexOf("export const policyPageKeys"), source.indexOf("export const policyTitleTranslations"));
  assert.deepEqual(expected.filter((key) => registry.includes(`"${key}"`)), expected);
  for (const [key, sortOrder] of expected.map((key, index) => [key, (index + 1) * 10] as const)) {
    const section = source.slice(source.indexOf(`  "${key}": {`, source.indexOf("export const staticPolicyPages")));
    assert(section.includes(`sortOrder: ${sortOrder}`), `${key} must use sort order ${sortOrder}`);
  }
  for (const locale of ["zh", "en", "es", "fr", "ru", "ar"]) assert(source.includes(`${locale}:`));
  assert(source.includes("cookiePolicyDefaultContent"));
  assert(source.includes("createdTranslations"));
  console.log("Policy page registry tests passed.");
}

run().catch((error) => { console.error(error); process.exitCode = 1; });
