import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const locales = ["zh", "en", "es", "fr", "ru", "ar"] as const;

function collectKeys(value: unknown, prefix = ""): string[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return prefix ? [prefix] : [];
  }

  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
    collectKeys(child, prefix ? `${prefix}.${key}` : key)
  );
}

async function run() {
  const messages = await Promise.all(
    locales.map(async (locale) => ({
      locale,
      value: JSON.parse(await readFile(`messages/${locale}.json`, "utf8")) as unknown
    }))
  );
  const baseline = new Set(collectKeys(messages.find((item) => item.locale === "en")?.value));

  for (const { locale, value } of messages) {
    const keys = new Set(collectKeys(value));
    const missing = [...baseline].filter((key) => !keys.has(key));
    const extra = [...keys].filter((key) => !baseline.has(key));
    assert.deepEqual(missing, [], `${locale} is missing message keys: ${missing.join(", ")}`);
    assert.deepEqual(extra, [], `${locale} has extra message keys: ${extra.join(", ")}`);
  }

  for (const required of [
    "nav.products",
    "nav.blog",
    "nav.faq",
    "nav.contact",
    "footer",
    "contact",
    "account",
    "orders",
    "products"
  ]) {
    assert.ok(
      [...baseline].some((key) => key === required || key.startsWith(`${required}.`)),
      `English baseline must include ${required}`
    );
  }

  console.log("Message key contract checks passed.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
