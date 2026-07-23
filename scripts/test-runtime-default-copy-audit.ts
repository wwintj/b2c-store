import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const roots = ["src", "messages"] as const;
const extensions = new Set([".ts", ".tsx", ".json", ".js", ".mjs"]);
const prohibited = [
  { type: "legacy brand", pattern: /B2C Store(?: Admin)?/g },
  {
    type: "traditional default",
    pattern:
      /[與為時會個這還從後於關聯絡產頁圖顯標題說導連選義務開啟設儲發佈實數據購車訂顧資訊預郵帳號碼錯誤請嘗過頻權註冊點僅暫內結敗許貨單庫複製狀態額戶審備員當閾評價認幣種國區規則確檢負稅虛擬籤篩輸記錄動緩徑運費滿對總計讀寫長張條項載檔網鏈類別轉應無將來處刪輯視達體萬異漢聲稱隱屬續現驗證]/g
  }
];
const allowedFiles = new Set([
  // This module is the converter table itself, not runtime copy.
  "src/lib/admin/seo-admin-ui.ts"
]);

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
    if (allowedFiles.has(file)) continue;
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
