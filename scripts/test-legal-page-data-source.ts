import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function run() {
  const files = [
    "src/app/privacy-policy/page.tsx",
    "src/app/[locale]/privacy-policy/page.tsx",
    "src/app/cookie-policy/page.tsx",
    "src/app/[locale]/cookie-policy/page.tsx"
  ];
  for (const file of files) {
    const source = await readFile(file, "utf8");
    assert(source.includes("PolicyPageContent"), `${file} must use PolicyPageContent`);
    assert(source.includes("buildPolicyPageMetadata"), `${file} must use unified metadata`);
    assert(!source.includes("LegalPageContent"));
    assert(!source.includes("buildLegalPageMetadata"));
    assert(!source.includes("getLegalPagesSettings"));
  }

  const activeFiles = [
    "src/app/layout.tsx",
    "src/components/storefront-shell.tsx",
    "src/lib/admin/site-launch-checklist.ts",
    "src/lib/admin/seo-live-checks.ts",
    "src/lib/admin/production-health.ts"
  ];
  for (const file of activeFiles) {
    const source = await readFile(file, "utf8");
    assert(!source.includes("getLegalPagesSettings"), `${file} must not read the legacy setting`);
  }
  console.log("Legal page data source tests passed.");
}

run().catch((error) => { console.error(error); process.exitCode = 1; });
