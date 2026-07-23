import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { adminNav, findActiveAdminItemHref } from "../src/lib/admin/admin-navigation";

async function run() {
  const content = adminNav.find((section) => section.id === "content");
  assert.equal(content?.label, "页面管理");
  assert.deepEqual(content?.items.map((item) => [item.href, item.label]), [
    ["/admin/settings/home", "首页内容"],
    ["/admin/about", "关于我们"],
    ["/admin/content/contact-us", "Contact Us 页面"],
    ["/admin/faqs", "FAQ 管理"],
    ["/admin/content/legal", "法律与合规"]
  ]);
  assert.equal(adminNav.flatMap((section) => section.items).filter((item) => item.label === "法律与合规").length, 1);
  for (const path of [
    "/admin/content/legal",
    "/admin/content/legal/cookie-consent",
    "/admin/content/policies/privacy-policy/edit",
    "/admin/settings/legal-pages",
    "/admin/seo/cookie-consent"
  ]) assert.equal(findActiveAdminItemHref(path), "/admin/content/legal");

  const [policyRoute, legalRoute, cookieRoute, subnav] = await Promise.all([
    readFile("src/app/admin/content/policies/page.tsx", "utf8"),
    readFile("src/app/admin/settings/legal-pages/page.tsx", "utf8"),
    readFile("src/app/admin/seo/cookie-consent/page.tsx", "utf8"),
    readFile("src/components/admin/legal-compliance-subnav.tsx", "utf8")
  ]);
  assert(policyRoute.includes('redirect("/admin/content/legal")'));
  assert(legalRoute.includes('redirect("/admin/content/legal")'));
  assert(cookieRoute.includes('redirect("/admin/content/legal/cookie-consent")'));
  assert(subnav.includes('aria-current={active ? "page" : undefined}'));
  console.log("Legal compliance navigation tests passed.");
}

run().catch((error) => { console.error(error); process.exitCode = 1; });
