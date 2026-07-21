import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

function functionSource(source: string, start: string, end: string) {
  const startIndex = source.indexOf(start);
  const endIndex = source.indexOf(end, startIndex + start.length);
  assert(startIndex >= 0, `Missing ${start}`);
  assert(endIndex > startIndex, `Missing ${end}`);
  return source.slice(startIndex, endIndex);
}

const adminActions = readFileSync("src/lib/admin/customer-ticket-actions.ts", "utf8");
const customerActions = readFileSync("src/lib/contact-actions.ts", "utf8");
const accountDetail = readFileSync("src/app/[locale]/account/messages/[id]/page.tsx", "utf8");
const accountList = readFileSync("src/app/[locale]/account/messages/page.tsx", "utf8");
const accountForm = readFileSync("src/components/account/contact-ticket-form.tsx", "utf8");
const replyForm = readFileSync("src/components/account/contact-message-thread-reply-form.tsx", "utf8");
const customerReadMarker = readFileSync("src/components/account/mark-customer-ticket-admin-replies-read.tsx", "utf8");
const notificationSource = readFileSync("src/lib/notifications/lead-notifications.ts", "utf8");

const adminReply = functionSource(adminActions, "export async function replyCustomerTicket", "export async function markCustomerTicketRepliesRead");
assert.match(adminReply, /requireSuperAdmin/);
assert.match(adminReply, /getCustomerTicket\(ticketId\)/);
assert.match(adminReply, /prisma\.\$transaction/);
assert.match(adminReply, /senderType: "admin"/);
assert.match(adminReply, /toUserId: ticket\.userId/);
assert.match(adminReply, /sentByEmail: false/);
assert.match(adminReply, /readByCustomerAt: null/);
assert.match(adminReply, /readByAdminAt: sentAt/);
assert.ok(adminReply.indexOf("prisma.$transaction") < adminReply.indexOf("sendConfiguredEmail"), "site reply must be saved before email delivery");
assert.match(adminReply, /customer_ticket_reply_email_failed/);
assert.match(adminReply, /回复已保存到客户账户，但邮件通知发送失败/);

const adminRead = adminActions.slice(adminActions.indexOf("export async function markCustomerTicketRepliesRead"));
assert.match(adminRead, /requireSuperAdmin/);
assert.match(adminRead, /contactMessage: \{ userId: \{ not: null \} \}/);
assert.match(adminRead, /senderType: "customer"/);
assert.match(adminRead, /readByAdminAt: null/);

const createTicket = functionSource(customerActions, "export async function createContactTicket", "export async function replyCustomerContactMessage");
assert.match(createTicket, /userId: session\.user\.id/);
assert.match(createTicket, /notificationKind: "customer_ticket"/);
assert.match(createTicket, /adminPath: `\/admin\/customers\/tickets\/\$\{created\.id\}`/);

const customerReply = functionSource(customerActions, "export async function replyCustomerContactMessage", "export async function markCustomerTicketAdminRepliesRead");
assert.match(customerReply, /prisma\.\$transaction/);
assert.match(customerReply, /senderType: "customer"/);
assert.match(customerReply, /customerUserId: session\.user\.id/);
assert.match(customerReply, /readByAdminAt: null/);
assert.match(customerReply, /status: "in_progress"/);
assert.match(customerReply, /handledAt: null/);
assert.match(customerReply, /handledById: null/);
assert.match(customerReply, /contactMessageActivity\.create/);
assert.match(customerReply, /notificationKind: "customer_ticket_reply"/);

const customerRead = functionSource(customerActions, "export async function markCustomerTicketAdminRepliesRead", "export async function bulkUpdateContactMessages");
assert.match(customerRead, /contactMessage: \{ userId: session\.user\.id \}/);
assert.match(customerRead, /senderType: "admin"/);
assert.match(customerRead, /readByCustomerAt: null/);
assert.match(customerReadMarker, /useRouter/);
assert.match(customerReadMarker, /markCustomerTicketAdminRepliesRead\(formData\)[\s\S]*?\.then\([\s\S]*?router\.refresh\(\)/);
assert.match(customerReadMarker, /\.catch\(\(\) => undefined\)/);

assert.doesNotMatch(accountDetail, /contactMessageReply\.updateMany/);
assert.doesNotMatch(accountDetail, /prisma\.[a-zA-Z]+\.(?:create|update|updateMany|delete|deleteMany)/);
assert.match(accountDetail, /MarkCustomerTicketAdminRepliesRead/);
assert.match(accountDetail, /hasUnreadAdminReply \? <MarkCustomerTicketAdminRepliesRead/);
assert.doesNotMatch(accountDetail, /contactStatusLabels|contactCategoryLabels/);
assert.match(accountList, /contactMessage\.count/);
assert.match(accountList, /skip: \(page - 1\) \* pageSize/);
assert.match(accountList, /take: pageSize/);
assert.match(accountList, /orderBy: \{ updatedAt: "desc" \}/);
assert.doesNotMatch(accountList, /contactStatusLabels|contactCategoryLabels/);
assert.match(accountForm, /AccountActionToast/);
assert.match(replyForm, /AccountActionToast/);
assert.match(notificationSource, /notificationKind\?: "customer_ticket" \| "customer_ticket_reply"/);
assert.match(notificationSource, /客户回复了工单/);

for (const locale of ["zh", "en", "es", "fr", "ru", "ar"]) {
  const messages = JSON.parse(readFileSync(`messages/${locale}.json`, "utf8"));
  assert.deepEqual(Object.keys(messages.accountMessages.statuses).sort(), ["archived", "in_progress", "new", "read", "resolved", "spam"]);
  assert.deepEqual(Object.keys(messages.accountMessages.categories).sort(), ["after_sales", "business", "general", "order", "other", "payment", "product", "shipping"]);
}

console.log("Customer ticket flow checks passed.");
