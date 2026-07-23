import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const targetLocales = ["zh", "es", "fr", "ru", "ar"] as const;

const identicalValueAllowlist: Record<(typeof targetLocales)[number], Set<string>> = {
  zh: new Set([
    "productDetail.sku",
    "common.whatsapp",
    "header.favicon",
    "header.logoAlt"
  ]),
  es: new Set([
    "nav.blog",
    "productDetail.sku",
    "cart.subtotal",
    "cart.total",
    "checkout.subtotal",
    "checkout.total",
    "checkout.alipay",
    "checkout.wechatPay",
    "orders.total",
    "orders.subtotal",
    "orderLookup.subtotal",
    "orderLookup.total",
    "common.whatsapp",
    "common.wechat",
    "common.error",
    "header.favicon",
    "blog.title",
    "contact.wechat",
    "emailSubscription.marketingManagement"
  ]),
  fr: new Set([
    "nav.blog",
    "nav.faq",
    "products.stock",
    "productDetail.stock",
    "productDetail.sku",
    "cart.total",
    "checkout.total",
    "checkout.alipay",
    "checkout.wechatPay",
    "orders.total",
    "orders.actions",
    "orderLookup.total",
    "common.whatsapp",
    "common.wechat",
    "header.myMessages",
    "header.navigation",
    "header.favicon",
    "accountMessages.title",
    "accountMessages.thread",
    "accountMessages.message",
    "blog.title",
    "contact.wechat",
    "contact.message",
    "faq.title",
    "emailSubscription.marketingManagement",
    "productEditor.toolbar.image"
  ]),
  ru: new Set([
    "productDetail.sku",
    "checkout.alipay",
    "checkout.wechatPay",
    "common.whatsapp",
    "common.wechat",
    "header.favicon",
    "contact.wechat",
    "faq.title"
  ]),
  ar: new Set([
    "productDetail.sku",
    "checkout.alipay",
    "checkout.wechatPay",
    "common.whatsapp",
    "common.wechat",
    "contact.wechat"
  ])
};

function flattenStrings(
  value: unknown,
  prefix = "",
  result: Record<string, string> = {}
) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    if (prefix && typeof value === "string") result[prefix] = value;
    return result;
  }

  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    flattenStrings(child, prefix ? `${prefix}.${key}` : key, result);
  }
  return result;
}

async function run() {
  const english = flattenStrings(
    JSON.parse(await readFile("messages/en.json", "utf8")) as unknown
  );
  const violations: string[] = [];

  for (const locale of targetLocales) {
    const localized = flattenStrings(
      JSON.parse(await readFile(`messages/${locale}.json`, "utf8")) as unknown
    );

    for (const key of identicalValueAllowlist[locale]) {
      if (localized[key] !== english[key]) {
        violations.push(
          `${locale}:${key}: allowlist entry is stale; localized=${JSON.stringify(
            localized[key]
          )} english=${JSON.stringify(english[key])}`
        );
      }
    }

    for (const [key, englishValue] of Object.entries(english)) {
      const currentValue = localized[key];
      if (!englishValue.trim() || currentValue !== englishValue) continue;

      const allowed = identicalValueAllowlist[locale].has(key);
      if (!allowed) {
        violations.push(
          `${locale}:${key}: current=${JSON.stringify(currentValue)} ` +
            `english=${JSON.stringify(englishValue)} identical=true allowlisted=false`
        );
      }
    }
  }

  assert.deepEqual(
    violations,
    [],
    `Unlocalized message values:\n${violations.join("\n")}`
  );
  console.log("Message value localization checks passed.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
