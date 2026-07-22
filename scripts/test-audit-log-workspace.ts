import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { auditActionLabel, auditEntityHref } from "../src/lib/admin/audit-log-labels";

assert.equal(auditActionLabel("update_payment_status"), "修改支付状态");
assert.equal(auditActionLabel("unknown_action"), "unknown_action");
assert.equal(auditEntityHref("user", "abc"), "/admin/users/abc");
assert.equal(auditEntityHref("unknown", "abc"), null);
async function run() {
const [page, detail, audit] = await Promise.all([
  readFile("src/app/admin/audit-logs/page.tsx", "utf8"), readFile("src/app/admin/audit-logs/[id]/page.tsx", "utf8"), readFile("src/lib/admin/audit-log.ts", "utf8")
]);
for (const range of ["90d", "180d", "all"]) assert.ok(page.includes(range));
assert.ok(page.includes("最近高风险操作"));
assert.ok(page.includes("skip: (page - 1) * pageSize"));
assert.ok(detail.includes("redactSensitive"));
assert.ok(detail.includes("内部 Action Code"));
assert.ok(audit.includes("writeAuditLogWithClient"));
console.log("Audit log workspace checks passed.");
}
run().catch((error) => { console.error(error); process.exitCode = 1; });
