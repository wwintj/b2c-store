import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  buildGuestInquiryHref,
  buildGuestInquiryResultsHref,
  countActiveGuestInquiryAdvancedFilters,
  parseGuestInquiryFilters,
  safeGuestInquiryReturnTo,
  toggleGuestInquiryAttention
} from "../src/lib/admin/contact-messages-ui";

const parsed = parseGuestInquiryFilters({
  q: `  ${"x".repeat(120)}  `,
  status: "read",
  category: "after_sales",
  priority: "urgent",
  range: "30d",
  attention: "unread_reply",
  sort: "recently_updated",
  page: "4",
  pageSize: "50"
});
assert.equal(parsed.q.length, 100);
assert.equal(parsed.status, "read");
assert.equal(parsed.category, "after_sales");
assert.equal(parsed.priority, "urgent");
assert.equal(parsed.range, "30d");
assert.equal(parsed.attention, "unread_reply");
assert.equal(parsed.sort, "recently_updated");
assert.equal(parsed.page, 4);
assert.equal(parsed.pageSize, 50);

assert.deepEqual(parseGuestInquiryFilters({
  status: "bad",
  category: "bad",
  priority: "bad",
  range: "year",
  attention: "new",
  sort: "priority",
  page: "-1",
  pageSize: "100"
}), {
  q: "",
  status: "all",
  category: "all",
  priority: "all",
  range: "all",
  attention: "all",
  sort: "newest",
  page: 1,
  pageSize: 20
});

const href = buildGuestInquiryHref(parsed);
for (const key of ["q", "status", "category", "priority", "range", "attention", "sort", "page", "pageSize"]) {
  assert.match(href, new RegExp(`[?&]${key}=`), `${key} must survive list URL construction`);
}
assert.equal(buildGuestInquiryHref(parseGuestInquiryFilters({})), "/admin/contact/messages");
assert.match(buildGuestInquiryResultsHref(parsed), /#contact-results$/);

for (const accepted of [
  "/admin/contact/messages",
  "/admin/contact/messages?status=new&page=2",
  "/admin/contact/messages?priority=urgent#contact-results"
]) assert.equal(safeGuestInquiryReturnTo(accepted), accepted);
for (const rejected of [
  "https://evil.example/admin/contact/messages",
  "//evil.example/admin/contact/messages",
  "javascript:alert(1)",
  "data:text/plain,hello",
  "/admin/contact/messages-extra",
  "/admin/contact/messages/123",
  "/admin/contact/123"
]) assert.equal(safeGuestInquiryReturnTo(rejected), "/admin/contact/messages");

const defaults = parseGuestInquiryFilters({});
assert.equal(countActiveGuestInquiryAdvancedFilters(defaults), 0);
assert.equal(countActiveGuestInquiryAdvancedFilters(parsed), 8);
for (const [input, key, value] of [
  [{ status: "new" }, "status", "new"],
  [{ status: "in_progress" }, "status", "in_progress"],
  [{ attention: "unread_reply" }, "attention", "unread_reply"],
  [{ attention: "important" }, "attention", "important"],
  [{ range: "7d" }, "range", "7d"]
] as const) {
  const quickFilter = parseGuestInquiryFilters(input);
  assert.equal(quickFilter[key], value);
  assert.equal(countActiveGuestInquiryAdvancedFilters(quickFilter), 1);
}
assert.equal(toggleGuestInquiryAttention(defaults, "important").attention, "important");
assert.equal(toggleGuestInquiryAttention({ ...defaults, attention: "important" }, "important").attention, "all");

const contactSource = readFileSync("src/lib/contact.ts", "utf8");
const actionsSource = readFileSync("src/lib/contact-actions.ts", "utf8");
const listPageSource = readFileSync("src/app/admin/contact/messages/page.tsx", "utf8");
const listComponentSource = readFileSync("src/components/admin/contact-messages-table.tsx", "utf8");
const detailSource = readFileSync("src/app/admin/contact/messages/[id]/page.tsx", "utf8");
const legacyDetailSource = readFileSync("src/app/admin/contact/[id]/page.tsx", "utf8");
const replyFormSource = readFileSync("src/components/admin/contact-message-reply-form.tsx", "utf8");
const editorSource = readFileSync("src/components/admin/contact-message-editor.tsx", "utf8");
const markReadSource = readFileSync("src/components/admin/mark-guest-inquiry-replies-read.tsx", "utf8");
const followUpSource = readFileSync("src/components/admin/contact-follow-up-notes-panel.tsx", "utf8");
const dashboardSource = readFileSync("src/lib/admin/admin-dashboard.ts", "utf8");

assert.match(listPageSource, /audience: "guest"/);
assert.match(contactSource, /normalizedAudience === "guest"[\s\S]*?\{ userId: null \}/);
assert.match(contactSource, /priority: \{ in: \["high", "urgent"\] \}/);
assert.match(contactSource, /senderType: "customer", readByAdminAt: null/);
assert.match(contactSource, /normalizedPageSize = parsedPageSize === 50 \? 50 : 20/);
assert.match(contactSource, /getSiteSettings\(\)/);
assert.match(contactSource, /zonedDateTimeToUtc/);
assert.match(contactSource, /findFirst\(\{[\s\S]*audience === "guest" \? \{ userId: null \}/);
assert.match(dashboardSource, /const guestOnly = \{ userId: null \} as const/);

const listQueryStart = contactSource.indexOf("export async function getContactMessages");
const detailQueryStart = contactSource.indexOf("export async function getContactMessageById");
const listQuerySource = contactSource.slice(listQueryStart, detailQueryStart);
assert.doesNotMatch(listQuerySource, /activities:/, "list query must not load full activity history");
assert.match(listQuerySource, /followUpNotes:[\s\S]*take: 1/);
assert.match(listQuerySource, /replies:[\s\S]*take: 1/);
assert.match(listQuerySource, /_count:/);
assert.doesNotMatch(listQuerySource, /content: true/, "list follow-up summary must not load note content");

assert.doesNotMatch(actionsSource, /export async function deleteContactMessage/);
assert.doesNotMatch(actionsSource, /contactMessage\.delete\(/);
assert.doesNotMatch(actionsSource, /contactMessage\.deleteMany\(/);
assert.match(actionsSource, /action === "delete"[\s\S]*当前不支持永久删除访客询盘/);
assert.match(actionsSource, /where: \{ id: \{ in: ids \}, userId: null \}/);
assert.match(actionsSource, /where: \{ id, userId: null \}/);
assert.match(followUpSource, /softDeleteContactMessageFollowUpNote/);

assert.doesNotMatch(listComponentSource, /deleteContactMessage|批量删除|删除此留言|min-w-\[1040px\]/);
assert.doesNotMatch(editorSource, /deleteContactMessage|删除此留言|Trash2/);
for (const heading of ["客户", "询盘", "来源", "优先级", "状态", "操作"]) {
  assert.match(listComponentSource, new RegExp(`>${heading}<`));
}
assert.doesNotMatch(listComponentSource, /hidden overflow-hidden rounded-xl border lg:block/);
assert.match(listComponentSource, /grid gap-3 lg:hidden/);
assert.match(listComponentSource, /selectedIds\.length \?/);
assert.match(listComponentSource, /AdminToast/);
assert.match(listPageSource, /id="contact-results"/);
assert.match(listPageSource, /guestInquiryPageWindow/);
assert.match(listPageSource, /<details className="group rounded-xl border bg-card shadow-sm">/);
assert.doesNotMatch(listPageSource, /const advancedOpen|open=\{advancedOpen\}/);
const advancedDetailsStart = listPageSource.indexOf('<details className="group rounded-xl border bg-card shadow-sm">');
const advancedDetailsTagEnd = listPageSource.indexOf(">", advancedDetailsStart);
const advancedDetailsTag = listPageSource.slice(advancedDetailsStart, advancedDetailsTagEnd + 1);
assert(advancedDetailsStart >= 0, "advanced filters details must exist");
assert.doesNotMatch(advancedDetailsTag, /\s(?:open|defaultOpen)(?:\s|=|>)/);
assert.match(listPageSource, /countActiveGuestInquiryAdvancedFilters\(filters\)/);
assert.match(listPageSource, /advancedCount/);
assert.match(listPageSource, /已启用 \{advancedCount\} 项条件/);
for (const expression of [
  'toggleGuestInquiryStatus(filters, "new")',
  'toggleGuestInquiryAttention(filters, "unread_reply")',
  'toggleGuestInquiryStatus(filters, "in_progress")',
  'toggleGuestInquiryAttention(filters, "important")',
  'toggleGuestInquiryRange(filters, "7d")'
]) {
  assert(listPageSource.includes(expression), `quick filter must remain: ${expression}`);
}

const rowActionsStart = listComponentSource.indexOf("function RowActions");
const emptyStateStart = listComponentSource.indexOf("if (!messages.length)", rowActionsStart);
const rowActionsSource = listComponentSource.slice(rowActionsStart, emptyStateStart);
assert.match(rowActionsSource, /layout\?: "desktop" \| "mobile"/);
assert.match(rowActionsSource, /layout === "desktop"[\s\S]*?"flex-nowrap items-center whitespace-nowrap"[\s\S]*?: "flex-wrap"/);
assert.equal((rowActionsSource.match(/className="shrink-0"/g) || []).length, 3);
assert.doesNotMatch(rowActionsSource, /layout === "desktop"[\s\S]*?\? "[^"]*flex-wrap/);
assert.match(listComponentSource, /<RowActions message=\{message\} layout="desktop" \/>/);
assert.match(listComponentSource, /<RowActions message=\{message\} layout="mobile" \/>/);
assert.match(listComponentSource, /hidden overflow-x-auto rounded-xl border lg:block/);
assert.match(listComponentSource, /min-w-\[990px\]/);
assert.match(listComponentSource, /w-\[340px\][^>]*>操作</);

const desktopHeaderStart = listComponentSource.indexOf("<thead");
const desktopHeaderEnd = listComponentSource.indexOf("</thead>", desktopHeaderStart);
const desktopHeaderSource = listComponentSource.slice(desktopHeaderStart, desktopHeaderEnd);
assert.equal((desktopHeaderSource.match(/<th(?:\s|>)/g) || []).length, 7);
for (const label of ["查看详情", "设为跟进中", "设为已处理", "设为已关闭", "恢复为新询盘", "设为高优先级"]) {
  assert.match(listComponentSource, new RegExp(label));
}
assert.match(rowActionsSource, /priority !== "high" && priority !== "urgent"/);
assert.match(rowActionsSource, /quickUpdate\(message\.id, \{ status: next\.status \}\)/);
assert.match(rowActionsSource, /quickUpdate\(message\.id, \{ priority: "high" \}\)/);
assert.match(rowActionsSource, /buildGuestInquiryDetailHref\(message\.id, returnTo\)/);
assert.match(rowActionsSource, /disabled=\{pending\}/);

assert.match(actionsSource, /const sendResult = await sendConfiguredEmail/);
const sendIndex = actionsSource.indexOf("const sendResult = await sendConfiguredEmail");
const createReplyIndex = actionsSource.indexOf("const createdReply = await tx.contactMessageReply.create", sendIndex);
assert(sendIndex >= 0 && createReplyIndex > sendIndex, "email delivery must complete before the reply record is created");
assert.match(actionsSource, /if \(!sendResult\.ok\)[\s\S]*询盘状态和回复记录均未更改/);
assert.match(actionsSource, /sentByEmail: true/);
assert.match(actionsSource, /emailSentAt: sentAt/);
assert.doesNotMatch(replyFormSource, /sendEmail|仅保存站内回复|同時發送/);
assert.match(replyFormSource, /disabled=\{cannotSend\}/);
assert.match(replyFormSource, /发送邮件并记录回复/);
assert.match(replyFormSource, /AdminToast/);

assert.doesNotMatch(detailSource, /prisma\.contactMessageReply\.updateMany/);
assert.match(detailSource, /getContactMessageById\(id, "guest"\)/);
assert.match(detailSource, /MarkGuestInquiryRepliesRead/);
assert.match(markReadSource, /markGuestInquiryRepliesRead/);
assert.match(actionsSource, /export async function markGuestInquiryRepliesRead/);
assert.match(actionsSource, /senderType: "customer"[\s\S]*readByAdminAt: null/);
assert.match(legacyDetailSource, /admin\/contact\/messages\/\[id\]\/page/);
assert.match(detailSource, /safeGuestInquiryReturnTo/);
assert.match(detailSource, /<Link href=\{returnTo\}>返回访客询盘<\/Link>/);

for (const source of [contactSource, listPageSource, listComponentSource, detailSource, replyFormSource, editorSource]) {
  assert.doesNotMatch(source, /已回复|已解决/, "resolved must use the neutral 已处理 label in guest inquiry admin UI");
}

console.log("Admin guest inquiries workspace checks passed.");
