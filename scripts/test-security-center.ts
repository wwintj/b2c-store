import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function run() {
const [overview, attempts, locks, action, subnav] = await Promise.all([
  readFile("src/app/admin/security/page.tsx", "utf8"), readFile("src/app/admin/security/login-attempts/page.tsx", "utf8"),
  readFile("src/app/admin/security/locks/page.tsx", "utf8"), readFile("src/lib/admin/security-actions.ts", "utf8"),
  readFile("src/components/admin/system-security-subnav.tsx", "utf8")
]);
for (const label of ["安全概览", "登录活动", "锁定管理", "我的密码"]) assert.ok(subnav.includes(label));
for (const field of ["page", "pageSize", "status", "range", "email", "ip", "role"]) assert.ok(attempts.includes(field));
assert.ok(attempts.includes("skip: (page - 1) * pageSize"));
assert.ok(locks.includes("email_ip"));
assert.ok(locks.includes("skip: (page - 1) * pageSize"));
assert.ok(action.includes('action: "unlock_login_lock"'));
assert.ok(action.includes("writeAuditLogWithClient(tx"));
assert.ok(overview.includes("loginSecurityRules"));
console.log("Security center checks passed.");
}
run().catch((error) => { console.error(error); process.exitCode = 1; });
