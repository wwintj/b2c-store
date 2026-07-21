import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  buildCustomerTicketDetailHref,
  parseCustomerTicketFilters,
  safeCustomerTicketReturnTo,
  toggleCustomerTicketAttention,
  toggleCustomerTicketStatus
} from "../src/lib/admin/customer-tickets-ui";

function functionSource(source: string, start: string, end: string) {
  const startIndex = source.indexOf(start);
  const endIndex = source.indexOf(end, startIndex + start.length);
  assert(startIndex >= 0, `Missing ${start}`);
  assert(endIndex > startIndex, `Missing ${end}`);
  return source.slice(startIndex, endIndex);
}

const listPage = readFileSync("src/app/admin/customers/tickets/page.tsx", "utf8");
const tableSource = readFileSync("src/components/admin/customer-tickets-table.tsx", "utf8");
const detailPage = readFileSync("src/app/admin/customers/tickets/[id]/page.tsx", "utf8");
const editorSource = readFileSync("src/components/admin/customer-ticket-editor.tsx", "utf8");
const replyForm = readFileSync("src/components/admin/customer-ticket-reply-form.tsx", "utf8");
const adminReadMarker = readFileSync("src/components/admin/mark-customer-ticket-replies-read.tsx", "utf8");
const querySource = readFileSync("src/lib/admin/customer-tickets.ts", "utf8");
const actionSource = readFileSync("src/lib/admin/customer-ticket-actions.ts", "utf8");
const menuCountSource = readFileSync("src/lib/admin/admin-menu-counts.ts", "utf8");
const navigationSource = readFileSync("src/lib/admin/admin-navigation.ts", "utf8");
const guestPage = readFileSync("src/app/admin/contact/messages/page.tsx", "utf8");
const bulkAction = functionSource(actionSource, "export async function bulkUpdateCustomerTickets", "export async function replyCustomerTicket");
const replyAction = functionSource(actionSource, "export async function replyCustomerTicket", "export async function markCustomerTicketRepliesRead");
const desktopHeader = functionSource(tableSource, "<thead", "</thead>");
const desktopTable = functionSource(tableSource, "<table", "</table>");
const mainLayout = functionSource(detailPage, '<main className="min-w-0 space-y-5">', "</main>");
const asideLayout = functionSource(detailPage, '<aside className="space-y-5 xl:sticky xl:top-4 xl:self-start">', "</aside>");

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
assert.match(listPage, /bg-card p-3/);
assert.match(listPage, /text-xl font-semibold/);
assert.equal(desktopHeader.match(/<th\b/g)?.length, 6);
for (const label of ["客户", "工单", "分类", "状态", "操作"]) assert.match(desktopHeader, new RegExp(`>${label}<`));
assert.doesNotMatch(desktopHeader, />更新时间</);
assert.match(desktopTable, /更新于 \{formatDateTime\(ticket\.updatedAt\)\}/);
assert.match(desktopTable, /px-3 py-3/);
assert.doesNotMatch(desktopTable, /px-3 py-4/);
assert.match(desktopTable, /flex flex-nowrap items-center gap-2 whitespace-nowrap/);
assert.match(desktopTable, /查看详情/);
assert.match(desktopTable, /设为高优先级/);
for (const label of ["设为处理中", "设为已解决", "设为已关闭", "恢复为新工单"]) assert.match(tableSource, new RegExp(label));
assert.doesNotMatch(detailPage, /export \{ default \} from/);
assert.match(detailPage, /getAdminCustomerTicketById/);
assert.match(detailPage, /CustomerTicketReplyForm/);
assert.match(detailPage, /status === "archived" \|\| status === "spam"/);
assert.match(detailPage, /replyDisabled=\{replyDisabled\}/);
assert.doesNotMatch(detailPage, /prisma\.[a-zA-Z]+\.(?:create|update|updateMany|delete|deleteMany)/);
assert.match(replyForm, /disabled=\{replyDisabled\}/);
assert.match(replyForm, /disabled=\{pending \|\| replyDisabled\}/);
assert.match(replyForm, /已关闭或标记为垃圾信息/);
assert.match(replyForm, /rows=\{6\}/);
assert.ok(mainLayout.indexOf("站内对话") < mainLayout.indexOf("CustomerTicketReplyForm"));
assert.ok(mainLayout.indexOf("CustomerTicketReplyForm") < mainLayout.indexOf("活动记录"));
assert.doesNotMatch(mainLayout, /客户与工单信息/);
assert.ok(asideLayout.indexOf("客户与工单信息") < asideLayout.indexOf("CustomerTicketEditor"));
assert.ok(asideLayout.indexOf("CustomerTicketEditor") < asideLayout.indexOf("技术信息"));
for (const label of ["工单 ID", "客户账户 ID", "处理人 ID"]) assert.match(asideLayout, new RegExp(label));
assert.match(asideLayout, /<details className=/);
assert.doesNotMatch(asideLayout, /<details[^>]+\bopen\b|defaultOpen/);
assert.match(editorSource, /处理设置/);
assert.match(editorSource, /内部备注/);
assert.match(adminReadMarker, /useRouter/);
assert.match(adminReadMarker, /markCustomerTicketRepliesRead\(formData\)[\s\S]*?\.then\([\s\S]*?router\.refresh\(\)/);
assert.match(adminReadMarker, /\.catch\(\(\) => undefined\)/);
assert.match(replyAction, /ticket\.status === "archived" \|\| ticket\.status === "spam"/);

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
assert.match(bulkAction, /const scopedIds = tickets\.map\(\(ticket\) => ticket\.id\)/);
assert.match(bulkAction, /prisma\.\$transaction\(async \(tx\) => \{[\s\S]*?tx\.contactMessage\.updateMany[\s\S]*?if \(action === "read"\) \{[\s\S]*?tx\.contactMessageReply\.updateMany/);
assert.match(bulkAction, /contactMessageId: \{ in: scopedIds \}/);
assert.match(bulkAction, /contactMessage: \{ userId: \{ not: null \} \}/);
assert.match(bulkAction, /senderType: "customer"/);
assert.match(bulkAction, /isInternal: false/);
assert.match(bulkAction, /readByAdminAt: null/);
assert.match(bulkAction, /data: \{ readByAdminAt: now, readAt: now \}/);
assert.match(bulkAction, /customerRepliesMarkedRead: action === "read"/);
assert.match(bulkAction, /客户工单及其客户新回复标记为已读/);

console.log("Admin customer ticket workspace checks passed.");
