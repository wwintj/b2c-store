import assert from "node:assert/strict";
import {
  adminNav,
  findActiveAdminItemHref,
  findActiveAdminSectionId
} from "../src/lib/admin/admin-navigation";

const customers = adminNav.find((section) => section.id === "customers");

assert(customers, "customer management section must exist");
assert.equal(adminNav.some((section) => section.id === "inquiries"), false);
assert.equal(adminNav.some((section) => section.label === "客户沟通"), false);
assert.deepEqual(customers.items.map((item) => [item.href, item.label]), [
  ["/admin/customers", "客户概览"],
  ["/admin/contact/messages", "访客留言与询盘"],
  ["/admin/customers/tickets", "客户工单"],
  ["/admin/marketing/email-subscription", "邮件订阅"]
]);
assert.deepEqual(customers.badgeKeys, ["contactMessages", "customerTickets"]);
assert.equal(customers.autoOpenWhenBadged, true);
assert.equal(customers.items[0]?.badge, undefined);
assert.equal(customers.items[1]?.badge, "contactMessages");
assert.equal(customers.items[2]?.badge, "customerTickets");
assert.equal(customers.items[3]?.badge, undefined);

for (const [path, activeHref] of [
  ["/admin/customers", "/admin/customers"],
  ["/admin/customers/example", "/admin/customers"],
  ["/admin/contact/messages", "/admin/contact/messages"],
  ["/admin/contact/messages/example", "/admin/contact/messages"],
  ["/admin/customers/tickets", "/admin/customers/tickets"],
  ["/admin/customers/tickets/example", "/admin/customers/tickets"],
  ["/admin/marketing/email-subscription", "/admin/marketing/email-subscription"]
] as const) {
  assert.equal(findActiveAdminItemHref(path), activeHref);
  assert.equal(findActiveAdminSectionId(path), "customers");
}

console.log("Admin customer navigation tests passed.");
