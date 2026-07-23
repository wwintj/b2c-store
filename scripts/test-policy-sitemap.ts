import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function run() {
  const [policies, sitemap, footer] = await Promise.all([
    readFile("src/lib/content/policies.ts", "utf8"),
    readFile("src/app/sitemap.ts", "utf8"),
    readFile("src/components/storefront-shell.tsx", "utf8")
  ]);
  for (const key of ["privacy-policy", "cookie-policy", "terms-of-service", "shipping-policy", "refund-policy", "payment-policy"]) {
    assert(policies.includes(`"${key}"`));
  }
  assert(policies.includes('page.status === "published"'));
  assert(sitemap.includes("getPublishedPolicySitemapPages"));
  assert(sitemap.includes("localizedEntries(`/${page.key}`"));
  assert(footer.includes("getFooterPolicyLinks(locale)"));
  assert(!footer.includes("getLegalPagesSettings"));
  assert(!footer.includes("legalFooterLinks.map"));
  console.log("Policy sitemap and footer tests passed.");
}

run().catch((error) => { console.error(error); process.exitCode = 1; });
