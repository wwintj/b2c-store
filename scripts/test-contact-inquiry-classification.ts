import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  buildContactSourceMessage,
  buildProductInquiryMessage,
  parseProductInquiryMessage,
  parseProductInquiryNotificationContext
} from "../src/lib/contact-product-context";

function functionSource(source: string, startMarker: string, endMarker: string) {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start + startMarker.length);
  assert(start >= 0, `Missing function marker: ${startMarker}`);
  assert(end > start, `Missing end marker: ${endMarker}`);
  return source.slice(start, end);
}

const actionsSource = readFileSync("src/lib/contact-actions.ts", "utf8");
const contactFormSource = readFileSync("src/components/contact/contact-form.tsx", "utf8");
const guestQuerySource = readFileSync("src/lib/contact.ts", "utf8");
const dashboardSource = readFileSync("src/lib/admin/admin-dashboard.ts", "utf8");
const auditScriptSource = readFileSync("scripts/check-misclassified-contact-inquiries.ts", "utf8");

const submitSource = functionSource(
  actionsSource,
  "export async function submitContactMessage",
  "export async function updateContactMessage"
);
assert.match(submitSource, /const requestHeaders = await headers\(\)/);
assert.match(submitSource, /contactMessage\.create\(\{[\s\S]*?userId: null/);
assert.doesNotMatch(submitSource, /auth\(\)/);
assert.doesNotMatch(submitSource, /userId: session\?\.user\?\.id/);
assert.match(submitSource, /readProductContextFromFormData/);
assert.match(submitSource, /readContactSourceContextFromFormData/);
assert.match(submitSource, /buildProductInquiryMessage/);
assert.match(submitSource, /buildContactSourceMessage/);
assert.match(submitSource, /getClientIp\(requestHeaders\)/);
assert.match(submitSource, /getUserAgent\(requestHeaders\)/);
assert.match(submitSource, /sendLeadNotificationIfEnabled/);
assert.match(submitSource, /notifyCustomer/);

const ticketSource = functionSource(
  actionsSource,
  "export async function createContactTicket",
  "export async function replyCustomerContactMessage"
);
assert.match(ticketSource, /const session = await auth\(\)/);
assert.match(ticketSource, /userId: session\.user\.id/);

assert.match(contactFormSource, /submitContactMessage\(formData\)/);
assert.match(contactFormSource, /formData\.append\("source", "product"\)/);
assert.match(contactFormSource, /formData\.append\("productSlug", productContext\.productSlug\)/);
assert.match(contactFormSource, /formData\.append\("productTitle", productContext\.productTitle\)/);
assert.match(contactFormSource, /formData\.append\("sourcePath", sourcePath\)/);

const productMessage = buildProductInquiryMessage("Need a quote", {
  source: "product",
  productSlug: "industrial-pump",
  productTitle: "Industrial Pump",
  sourceLocale: "en",
  sourcePath: "/en/products/industrial-pump"
});
const parsedProduct = parseProductInquiryMessage(productMessage);
assert.equal(parsedProduct.context?.productSlug, "industrial-pump");
assert.equal(parsedProduct.context?.productTitle, "Industrial Pump");
assert.equal(parsedProduct.context?.sourcePath, "/en/products/industrial-pump");
assert.equal(parsedProduct.customerMessage, "Need a quote");

const contactMessage = buildContactSourceMessage("Please contact me", {
  sourceLocale: "zh",
  sourcePath: "/zh/contact-us"
});
const parsedContact = parseProductInquiryNotificationContext(contactMessage);
assert.equal(parsedContact.isProductInquiry, false);
assert.equal(parsedContact.sourceLocale, "zh");
assert.equal(parsedContact.sourcePath, "/zh/contact-us");
assert.equal(parsedContact.customerMessage, "Please contact me");

assert.match(guestQuerySource, /normalizedAudience === "guest"[\s\S]*?\{ userId: null \}/);
assert.match(dashboardSource, /const guestOnly = \{ userId: null \} as const/);

assert.match(auditScriptSource, /contactMessage\.findMany/);
assert.match(auditScriptSource, /userId: \{ not: null \}/);
assert.match(auditScriptSource, /parseProductInquiryMessage/);
assert.match(auditScriptSource, /parseProductInquiryNotificationContext/);
assert.match(auditScriptSource, /sampleLimit = 10/);
assert.match(auditScriptSource, /maskEmail/);
assert.doesNotMatch(
  auditScriptSource,
  /prisma\.[a-zA-Z]+\.(?:create|createMany|update|updateMany|upsert|delete|deleteMany)\s*\(/
);
assert.doesNotMatch(auditScriptSource, /ipAddress|userAgent/);
assert.doesNotMatch(auditScriptSource, /customerMessage/);

console.log("Contact inquiry classification checks passed.");
