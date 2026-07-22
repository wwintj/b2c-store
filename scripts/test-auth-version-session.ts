import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function run() {
const [schema, auth, guard, actions, changePassword] = await Promise.all([
  readFile("prisma/schema.prisma", "utf8"), readFile("src/auth.ts", "utf8"), readFile("src/lib/auth/guards.ts", "utf8"),
  readFile("src/lib/admin/user-actions.ts", "utf8"), readFile("src/lib/auth/change-password.ts", "utf8")
]);
assert.match(schema, /authVersion\s+Int\s+@default\(0\)\s+@map\("auth_version"\)/);
assert.match(schema, /passwordChangedAt\s+DateTime\?\s+@map\("password_changed_at"\)/);
assert.ok(auth.includes("token.authVersion = user.authVersion"));
assert.ok(auth.includes("currentUser.authVersion !== tokenAuthVersion"));
assert.ok(guard.includes("currentUser.authVersion !== (session.user.authVersion ?? 0)"));
for (const source of [actions, changePassword]) assert.ok(source.includes("authVersion: { increment: 1 }"));
for (const operation of ["reset_user_password", "force_sign_out_user", "update_user_email", "disable_user"]) assert.ok(actions.includes(operation));
console.log("Auth version session checks passed.");
}
run().catch((error) => { console.error(error); process.exitCode = 1; });
