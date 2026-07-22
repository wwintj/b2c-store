import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function run() {
const [guard, actions] = await Promise.all([
  readFile("src/lib/admin/super-admin-guard.ts", "utf8"), readFile("src/lib/admin/user-actions.ts", "utf8")
]);
assert.ok(guard.includes("FOR UPDATE"));
assert.ok(guard.includes("ORDER BY id"));
assert.ok(guard.includes("activeAdmins.length <= 1"));
assert.ok((actions.match(/assertActiveSuperAdminRemains\(/g) ?? []).length >= 2);
assert.ok(actions.includes("writeAuditLogWithClient(tx"));
console.log("Super-admin guard contract checks passed; real MySQL lock waiting still requires database validation.");
}
run().catch((error) => { console.error(error); process.exitCode = 1; });
