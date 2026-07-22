import assert from "node:assert/strict";
import { adminNav, findActiveAdminItemHref, findActiveAdminSectionId } from "../src/lib/admin/admin-navigation";

const system = adminNav.find((section) => section.id === "system");
assert.deepEqual(system?.items.map((item) => [item.href, item.label]), [
  ["/admin/users", "账户与权限"],
  ["/admin/security", "安全中心"],
  ["/admin/audit-logs", "操作日志"]
]);
assert.equal(adminNav.flatMap((section) => section.items).some((item) => item.href === "/admin/change-password"), false);
for (const path of ["/admin/security", "/admin/security/login-attempts", "/admin/security/locks", "/admin/change-password"]) {
  assert.equal(findActiveAdminItemHref(path), "/admin/security");
  assert.equal(findActiveAdminSectionId(path), "system");
}
console.log("System management navigation checks passed.");
