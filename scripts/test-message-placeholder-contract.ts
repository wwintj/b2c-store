import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const locales = ["zh", "en", "es", "fr", "ru", "ar"] as const;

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

function placeholders(value: string) {
  return [
    ...new Set(
      [...value.matchAll(/\{([A-Za-z_][A-Za-z0-9_]*)\b[^}]*\}/g)].map(
        (match) => match[1]
      )
    )
  ].sort();
}

async function run() {
  const messages = Object.fromEntries(
    await Promise.all(
      locales.map(async (locale) => [
        locale,
        flattenStrings(
          JSON.parse(await readFile(`messages/${locale}.json`, "utf8")) as unknown
        )
      ])
    )
  ) as Record<(typeof locales)[number], Record<string, string>>;
  const violations: string[] = [];

  for (const [key, englishValue] of Object.entries(messages.en)) {
    const expected = placeholders(englishValue);
    for (const locale of locales) {
      const actual = placeholders(messages[locale][key] ?? "");
      const missing = expected.filter((placeholder) => !actual.includes(placeholder));
      const extra = actual.filter((placeholder) => !expected.includes(placeholder));
      if (missing.length || extra.length) {
        violations.push(
          `${locale}:${key}: missing=[${missing.join(", ")}] extra=[${extra.join(", ")}]`
        );
      }
    }
  }

  assert.deepEqual(
    violations,
    [],
    `Message placeholder contract violations:\n${violations.join("\n")}`
  );
  console.log("Message placeholder contract checks passed.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
