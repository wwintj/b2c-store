import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function run() {
  const [overview, subscriptionPage, subscriptionForm, navigation] = await Promise.all([
    readFile("src/app/admin/customers/page.tsx", "utf8"),
    readFile("src/app/admin/marketing/email-subscription/page.tsx", "utf8"),
    readFile("src/components/admin/email-subscription-settings-form.tsx", "utf8"),
    readFile("src/lib/admin/admin-navigation.ts", "utf8")
  ]);

  assert.ok(overview.includes("getEmailSubscriberStats"));
  assert.ok(overview.includes("getSafeEmailSubscriberStats"));
  for (const label of ["邮件订阅", "总订阅数", "已订阅", "已退订", "今日新增", "本月新增", "进入邮件订阅"]) {
    assert.ok(overview.includes(label), `customer overview must contain ${label}`);
  }
  assert.ok(overview.includes('href="/admin/marketing/email-subscription"'));
  assert.equal(overview.includes("EmailSubscriberStatusButton"), false, "customer overview must not copy subscriber management actions");
  assert.equal(overview.includes("导出 CSV"), false, "customer overview must not copy CSV export");
  assert.equal(overview.includes("搜索邮箱"), false, "customer overview must not copy subscriber search");
  assert.equal(overview.includes("item.email"), false, "customer overview must not expose subscriber email rows");

  for (const required of ["getEmailSubscriptionWorkspaceStats", "emailSubscriberWhere", "subscriberStatuses", "导出 CSV", "搜索邮箱", "全部状态", "全部语言", "全部来源", "上一页", "下一页", "EmailSubscriberStatusButton", "EmailSubscriptionSettingsForm"]) {
    assert.ok(subscriptionPage.includes(required), `email subscription page must retain ${required}`);
  }
  for (const setting of ["showOnHome", "showOnFooter", "showOnBlogPost", "requireDoubleOptIn"]) {
    assert.ok(subscriptionForm.includes(setting), `email subscription form must retain ${setting}`);
  }
  assert.equal((navigation.match(/href: "\/admin\/marketing\/email-subscription"/g) ?? []).length, 1);

  console.log("Admin customer workspace checks passed.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
