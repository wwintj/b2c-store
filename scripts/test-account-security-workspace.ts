import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function run() {
const [list, detail, actions, registration] = await Promise.all([
  readFile("src/app/admin/users/page.tsx", "utf8"), readFile("src/app/admin/users/[id]/page.tsx", "utf8"),
  readFile("src/lib/admin/user-actions.ts", "utf8"), readFile("src/lib/auth/register.ts", "utf8")
]);
for (const view of ["admins", "customers", "disabled"]) assert.ok(list.includes(view));
assert.ok(list.includes("skip: (page - 1) * pageSize"));
assert.ok(list.includes("loginAttempt.groupBy"));
for (const section of ["账户摘要", "基本资料", "角色与状态", "登录与验证", "关联业务资料", "安全操作", "危险操作"]) assert.ok(detail.includes(section));
for (const action of ["updateUserProfile", "updateUserAccess", "resetUserPassword", "forceSignOutUser", "permanentlyDeleteUser"]) assert.ok(detail.includes(action));
assert.ok(actions.includes("emailVerifiedAt: null"));
assert.ok(actions.includes("administratorPassword"));
assert.ok(actions.includes("business_history_exists"));
assert.ok(actions.includes("validatePasswordPolicy"));
assert.ok(registration.includes("validatePasswordPolicy"));
console.log("Account security workspace checks passed.");
}
run().catch((error) => { console.error(error); process.exitCode = 1; });
