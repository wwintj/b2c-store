import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const roots = ["src", "messages"] as const;
const extensions = new Set([".ts", ".tsx", ".json", ".js", ".mjs"]);
const prohibited = [
  { type: "legacy brand", pattern: /B2C Store(?: Admin)?/g },
  { type: "traditional default", pattern: /產品|關於我們|部落格|聯絡我們|設置|儲存|發佈|實體|數位|單商戶/g }
];

async function filesUnder(root: string): Promise<string[]> {
  const entries = await readdir(root, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const target = path.join(root, entry.name);
      if (entry.isDirectory()) return filesUnder(target);
      return extensions.has(path.extname(entry.name)) ? [target] : [];
    })
  );
  return nested.flat();
}

async function run() {
  const files = [
    ...(await Promise.all(roots.map(filesUnder))).flat(),
    "prisma/seed.ts"
  ];
  const violations: string[] = [];

  for (const file of files) {
    const lines = (await readFile(file, "utf8")).split(/\r?\n/);
    lines.forEach((line, index) => {
      for (const rule of prohibited) {
        rule.pattern.lastIndex = 0;
        for (const match of line.matchAll(rule.pattern)) {
          violations.push(
            `${file}:${index + 1}: ${rule.type}: ${match[0]}`
          );
        }
      }
    });
  }

  assert.deepEqual(
    violations,
    [],
    `Runtime default copy violations:\n${violations.join("\n")}`
  );
  console.log("Runtime default copy audit passed.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
