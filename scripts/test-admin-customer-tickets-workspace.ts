import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  buildCustomerTicketDetailHref,
  parseCustomerTicketFilters,
  safeCustomerTicketReturnTo,
  toggleCustomerTicketAttention,
  toggleCustomerTicketStatus
} from "../src/lib/admin/customer-tickets-ui";

const listPage = readFileSync("src/app/admin/customers/tickets/page.tsx", "utf8");
const detailPage = readFileSync("src/app/admin/customers/tickets/[id]/page.tsx", "utf8");
const querySource = readFileSync("src/lib/admin/customer-tickets.ts", "utf8");
const actionSource = readFileSync("src/lib/admin/customer-ticket-actions.ts", "utf8");
const menuCountSource = readFileSync("src/lib/admin/admin-menu-counts.ts", "utf8");
const navigationSource = readFileSync("src/lib/admin/admin-navigation.ts", "utf8");
const guestPage = readFileSync("src/app/admin/contact/messages/page.tsx", "utf8");

const filters = parseCustomerTicketFilters({
  q: "  customer  ",
  status: "new",
  attention: "unread_reply",
  sort: "recently_updated",
  page: "-5",
  pageSize: "999"
});
assert.equal(filters.q, "customer");
assert.equal(filters.page, 1);
assert.equal(filters.pageSize, 20);
assert.equal(toggleCustomerTicketStatus(filters, "new").status, "all");
assert.equal(toggleCustomerTicketAttention(filters, "unread_reply").attention, "all");

assert.equal(safeCustomerTicketReturnTo("https://example.com"), "/admin/customers/tickets");
assert.equal(safeCustomerTicketReturnTo("//example.com"), "/admin/customers/tickets");
assert.equal(safeCustomerTicketReturnTo("javascript:alert(1)"), "/admin/customers/tickets");
assert.equal(safeCustomerTicketReturnTo("/admin/contact/messages"), "/admin/customers/tickets");
assert.equal(safeCustomerTicketReturnTo("/admin/customers/tickets/abc"), "/admin/customers/tickets");
assert.equal(
  safeCustomerTicketReturnTo("/admin/customers/tickets?status=new&page=2#customer-ticket-results"),
  "/admin/customers/tickets?status=new&page=2#customer-ticket-results"
);
assert.match(buildCustomerTicketDetailHref("ticket-1", "/admin/customers/tickets?page=2#customer-ticket-results"), /^\/admin\/customers\/tickets\/ticket-1\?returnTo=/);

assert.doesNotMatch(listPage, /功能尚未启用|Placeholder/);
assert.match(listPage, /getAdminCustomerTickets/);
assert.match(listPage, /<details className=/);
assert.doesNotMatch(listPage, /<details[^>]+\bopen\b|defaultOpen/);
assert.match(listPage, /CustomerTicketsTable/);
assert.doesNotMatch(detailPage, /export \{ default \} from/);
assert.match(detailPage, /getAdminCustomerTicketById/);
assert.match(detailPage, /CustomerTicketReplyForm/);
assert.doesNotMatch(detailPage, /prisma\.[a-zA-Z]+\.(?:create|update|updateMany|delete|deleteMany)/);

assert.match(querySource, /const customerOnly:[\s\S]*?userId: \{ not: null \}/);
assert.match(querySource, /where: \{ id, userId: \{ not: null \} \}/);
assert.match(querySource, /skip: \(selectedPage - 1\) \* filters\.pageSize/);
assert.match(querySource, /take: filters\.pageSize/);
assert.match(querySource, /\{ updatedAt: "desc" \}/);
assert.match(querySource, /readByAdminAt: null/);

assert.match(menuCountSource, /contactMessages: newContactMessages \+ unreadGuestReplies/);
assert.match(menuCountSource, /customerTickets: newCustomerTickets \+ unreadCustomerReplies/);
assert.match(menuCountSource, /userId: null/);
assert.match(menuCountSource, /userId: \{ not: null \}/);
assert.match(navigationSource, /href: "\/admin\/customers\/tickets", label: "客户工单", badge: "customerTickets"/);
assert.match(guestPage, /audience: "guest"/);

assert.doesNotMatch(actionSource, /contactMessage\.delete\s*\(/);
assert.doesNotMatch(actionSource, /contactMessage\.deleteMany\s*\(/);
assert.match(actionSource, /action === "delete"/);
assert.match(actionSource, /不支持永久删除/);

console.log("Admin customer ticket workspace checks passed.");
