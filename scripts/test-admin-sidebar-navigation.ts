import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  adminNav,
  findActiveAdminItemHref,
  findActiveAdminSectionId,
  isActiveAdminPath
} from "../src/lib/admin/admin-navigation";

async function run() {
const expectedIds = [
  "overview",
  "media",
  "blog",
  "products",
  "orders",
  "customers",
  "content",
  "seo",
  "notifications",
  "store-settings",
  "site-config",
  "checks",
  "system"
];
const expectedLabels = [
  "仪表盘",
  "媒体库",
  "博客管理",
  "产品管理",
  "订单管理",
  "客户管理",
  "页面管理",
  "SEO 管理",
  "通知管理",
  "商店设置",
  "站点配置",
  "检查中心",
  "系统管理"
];

assert.deepEqual(adminNav.map((section) => section.id), expectedIds, "top-level section IDs must follow the required order");
assert.deepEqual(adminNav.map((section) => section.label), expectedLabels, "top-level labels must follow the required order");
assert.equal(adminNav[1].id, "media");
assert.equal(adminNav[2].id, "blog");
assert.equal(adminNav[3].id, "products");
assert.equal(adminNav.at(-1)?.id, "system");

const byId = new Map(adminNav.map((section) => [section.id, section]));
assert.deepEqual(byId.get("media")?.items.map((item) => item.href), [
  "/admin/media",
  "/admin/media/upload",
  "/admin/media/seo-audit"
]);
assert.deepEqual(byId.get("blog")?.items.map((item) => item.label), ["文章列表", "新建文章", "分类管理", "标签管理", "Blog 设置"]);
assert.deepEqual(byId.get("products")?.items.map((item) => item.label), ["产品列表", "新增产品", "产品分类", "已删除产品", "商品评价"]);
assert.deepEqual(byId.get("customers")?.items.map((item) => [item.href, item.label]), [
  ["/admin/customers", "客户概览"],
  ["/admin/contact/messages", "访客留言与询盘"],
  ["/admin/customers/tickets", "客户工单"],
  ["/admin/marketing/email-subscription", "邮件订阅"]
]);
assert.deepEqual(byId.get("customers")?.badgeKeys, ["contactMessages", "customerTickets"]);
assert.equal(byId.get("customers")?.autoOpenWhenBadged, true);
assert.equal(byId.has("inquiries"), false);
assert.equal(adminNav.some((section) => section.label === "客户沟通"), false);
assert.deepEqual(byId.get("notifications")?.items.map((item) => item.label), [
  "通知概览",
  "Telegram 通知",
  "SMTP 通知",
  "Gmail API 通知",
  "通知事件设置",
  "客户沟通通知规则"
]);
assert.deepEqual(byId.get("store-settings")?.items.map((item) => [item.href, item.label]), [
  ["/admin/store-settings", "商店概览"],
  ["/admin/cart-settings", "销售设置"],
  ["/admin/payments", "支付设置"],
  ["/admin/checkout-settings", "结账与计费"],
  ["/admin/coupons", "优惠码管理"]
]);
assert.equal(byId.get("store-settings")?.items.length, 5, "store settings must contain exactly five workspace entries");
assert.deepEqual(
  byId.get("store-settings")?.items.find((item) => item.href === "/admin/checkout-settings")?.activePrefixes,
  ["/admin/settings/currency", "/admin/shipping", "/admin/tax"]
);
assert.deepEqual(byId.get("seo")?.items.map((item) => [item.href, item.label]), [
  ["/admin/seo", "SEO 概览"],
  ["/admin/seo/check", "SEO 综合检查"],
  ["/admin/seo/settings", "站点 SEO 设置"],
  ["/admin/seo/search-engines", "搜索引擎"],
  ["/admin/seo/url-lifecycle", "URL 管理"]
]);
assert.equal(byId.get("seo")?.items.length, 5);
assert.equal(byId.get("seo")?.items.some((item) => item.label === "基础 SEO 设置"), false);
assert.equal(byId.get("content")?.items.some((item) => item.href === "/admin/seo/ai-localization"), false);
assert.equal(byId.get("content")?.items.some((item) => item.label === "AI 多语言与 SEO 生成"), false);
assert.deepEqual(byId.get("content")?.items.map((item) => [item.href, item.label]), [
  ["/admin/content/home", "首页"],
  ["/admin/about", "关于我们"],
  ["/admin/content/contact-us", "联系我们"],
  ["/admin/faqs", "FAQ 管理"],
  ["/admin/content/legal", "法律与合规"]
]);
assert.deepEqual(byId.get("content")?.items.at(-1)?.activePrefixes, [
  "/admin/content/policies",
  "/admin/settings/legal-pages",
  "/admin/seo/cookie-consent"
]);
assert.equal(byId.get("seo")?.items.some((item) => item.href === "/admin/seo/ai-localization"), false);
assert.deepEqual(byId.get("site-config")?.items.map((item) => [item.href, item.label]), [
  ["/admin/settings", "站点配置概览"],
  ["/admin/settings/site", "基础设置"],
  ["/admin/settings/contact-channels", "联系方式"],
  ["/admin/settings/floating-contact", "浮动联系按钮"],
  ["/admin/settings/languages", "语言设置"],
  ["/admin/settings/authentication", "登录与注册"],
  ["/admin/settings/ai-content", "AI 内容生成"],
  ["/admin/settings/analytics", "数据统计与集成"],
  ["/admin/settings/header", "Header 导航"],
  ["/admin/settings/footer", "Footer 页脚"]
]);

const allItems = adminNav.flatMap((section) => section.items.map((item) => ({ ...item, sectionId: section.id })));
function matchingItems(href: string) {
  return allItems.filter((item) => item.href === href);
}

for (const removedHref of [
  "/admin/payments/stripe",
  "/admin/payments/paypal",
  "/admin/payments/alipay",
  "/admin/payments/wechat-pay",
  "/admin/settings/currency",
  "/admin/shipping",
  "/admin/tax"
]) {
  assert.equal(matchingItems(removedHref).length, 0, `${removedHref} must not remain a standalone sidebar entry`);
}

for (const href of ["/admin/seo", "/admin/seo/check", "/admin/seo/settings", "/admin/seo/search-engines", "/admin/seo/url-lifecycle"]) {
  assert.equal(matchingItems(href).length, 1, `${href} must appear exactly once in the admin sidebar`);
}

assert.equal(matchingItems("/admin/contact/messages").length, 1);
assert.equal(matchingItems("/admin/contact/messages")[0]?.badge, "contactMessages");
assert.equal(matchingItems("/admin/customers/tickets").length, 1, "customer tickets must remain available exactly once");
assert.equal(matchingItems("/admin/contact/messages")[0]?.sectionId, "customers");
assert.equal(matchingItems("/admin/customers/tickets")[0]?.sectionId, "customers");
assert.equal(matchingItems("/admin/customers/tickets")[0]?.badge, "customerTickets");
assert.equal(matchingItems("/admin/notifications/leads").length, 1, "lead notification rules must not be duplicated");
assert.equal(matchingItems("/admin/notifications/leads")[0]?.sectionId, "notifications");
assert.equal(matchingItems("/admin/marketing/email-subscription").length, 1, "email subscription must appear exactly once");
assert.equal(matchingItems("/admin/marketing/email-subscription")[0]?.sectionId, "customers");
assert.equal(matchingItems("/admin/orders")[0]?.badge, "orders");
assert.equal(matchingItems("/admin/reviews")[0]?.badge, "reviews");

assert.equal(findActiveAdminItemHref("/admin/customers/tickets"), "/admin/customers/tickets");
assert.equal(findActiveAdminItemHref("/admin/customers/tickets/ticket-1"), "/admin/customers/tickets");
assert.equal(findActiveAdminSectionId("/admin/customers/tickets/ticket-1"), "customers", "tickets must activate customer management");
assert.equal(findActiveAdminItemHref("/admin/contact/messages/message-1"), "/admin/contact/messages");
assert.equal(findActiveAdminSectionId("/admin/contact/messages/message-1"), "customers");
assert.equal(findActiveAdminItemHref("/admin/customers/customer-1"), "/admin/customers");
assert.equal(findActiveAdminSectionId("/admin/customers/customer-1"), "customers");
assert.equal(findActiveAdminItemHref("/admin/marketing/email-subscription"), "/admin/marketing/email-subscription");
assert.equal(findActiveAdminSectionId("/admin/marketing/email-subscription"), "customers");
assert.equal(findActiveAdminItemHref("/admin/notifications/leads"), "/admin/notifications/leads");
assert.equal(findActiveAdminSectionId("/admin/notifications/leads"), "notifications");
assert.equal(findActiveAdminSectionId("/admin/media/seo-audit"), "media");
assert.equal(findActiveAdminItemHref("/admin/seo/settings"), "/admin/seo/settings");
assert.equal(findActiveAdminSectionId("/admin/seo/settings"), "seo");
assert.equal(findActiveAdminItemHref("/admin/seo/ai-localization"), "/admin/settings/ai-content");
assert.equal(findActiveAdminSectionId("/admin/seo/ai-localization"), "site-config");
assert.equal(findActiveAdminItemHref("/admin/settings/ai-content"), "/admin/settings/ai-content");
assert.equal(findActiveAdminSectionId("/admin/settings/ai-content"), "site-config");
assert.equal(findActiveAdminSectionId("/admin/settings/analytics"), "site-config");
assert.equal(findActiveAdminItemHref("/admin/settings/authentication"), "/admin/settings/authentication");
assert.equal(findActiveAdminSectionId("/admin/settings/authentication"), "site-config");
for (const path of ["/admin/checkout-settings", "/admin/settings/currency", "/admin/shipping", "/admin/tax"]) {
  assert.equal(findActiveAdminItemHref(path), "/admin/checkout-settings", `${path} must activate the checkout workspace`);
  assert.equal(findActiveAdminSectionId(path), "store-settings", `${path} must activate store settings`);
}
for (const path of [
  "/admin/payments/stripe",
  "/admin/payments/paypal",
  "/admin/payments/alipay",
  "/admin/payments/wechat-pay"
]) {
  assert.equal(findActiveAdminItemHref(path), "/admin/payments", `${path} must activate payment settings`);
  assert.equal(findActiveAdminSectionId(path), "store-settings");
}
assert.equal(isActiveAdminPath("/admin/tax", {
  href: "/admin/checkout-settings",
  label: "结账与计费",
  activePrefixes: ["/admin/tax"]
}), true);
assert.equal(findActiveAdminItemHref("/admin"), "/admin");
assert.deepEqual(byId.get("system")?.items.map((item) => [item.href, item.label]), [
  ["/admin/users", "账户与权限"],
  ["/admin/security", "安全中心"],
  ["/admin/audit-logs", "操作日志"]
]);
assert.equal(matchingItems("/admin/change-password").length, 0);
for (const path of ["/admin/security/login-attempts", "/admin/security/locks", "/admin/change-password"]) {
  assert.equal(findActiveAdminItemHref(path), "/admin/security");
  assert.equal(findActiveAdminSectionId(path), "system");
}

const shellSource = await readFile("src/components/admin-shell.tsx", "utf8");
const sidebarSource = await readFile("src/components/admin-sidebar-nav.tsx", "utf8");
const countsSource = await readFile("src/lib/admin/admin-menu-counts.ts", "utf8");
const contactPageSource = await readFile("src/app/admin/contact/messages/page.tsx", "utf8");
const notificationSubnavSource = await readFile("src/components/admin/notification-subnav.tsx", "utf8");

assert(shellSource.includes('import { adminNav } from "@/lib/admin/admin-navigation"'));
assert(shellSource.includes('className="mb-5 rounded-lg border bg-card md:hidden"'), "mobile navigation must consume the shared configuration");
assert(shellSource.includes("preserveScrollPosition={false}"), "mobile navigation must not overwrite desktop scroll restoration");
assert(sidebarSource.includes('const sidebarOpenGroupsCookieName = "b2c_admin_sidebar_open_groups"'));
assert(sidebarSource.includes('const sidebarBadgeStateStorageKey = "b2c_admin_sidebar_badge_state"'));
assert(shellSource.includes('const sidebarOpenGroupsCookieName = "b2c_admin_sidebar_open_groups"'));
assert(countsSource.includes("contactMessages: newContactMessages + unreadGuestReplies"));
assert(countsSource.includes("customerTickets: newCustomerTickets + unreadCustomerReplies"));
assert(countsSource.includes("orders,"));
assert(countsSource.includes("reviews: pendingReviews + pendingReviewEdits"));
assert(contactPageSource.includes('title="访客留言与询盘"'));
assert(!contactPageSource.includes('title="访客留言 / 询盘管理"'));
assert(notificationSubnavSource.includes('{ href: "/admin/notifications/events", label: "通知事件设置" }'));
assert(notificationSubnavSource.includes('{ href: "/admin/notifications/leads", label: "客户沟通通知规则" }'));

console.log("Admin sidebar navigation tests passed.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
