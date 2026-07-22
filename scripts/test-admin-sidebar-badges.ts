import assert from "node:assert/strict";
import {
  formatAdminMenuBadgeCount,
  getSectionBadgeCount,
  observeSidebarBadgeCount,
  parseSidebarBadgeState,
  setSidebarBadgeDismissed,
  shouldAutoOpenBadgedSection,
  type SidebarBadgeState
} from "../src/lib/admin/admin-sidebar-badges";
import type { AdminMenuCounts } from "../src/lib/admin/admin-menu-counts";
import type { AdminNavSection } from "../src/lib/admin/admin-navigation";

const section: AdminNavSection = {
  id: "customers",
  label: "客户管理",
  badgeKeys: ["contactMessages", "customerTickets"],
  autoOpenWhenBadged: true,
  items: []
};

function counts(contactMessages: number, customerTickets: number): AdminMenuCounts {
  return { contactMessages, customerTickets, orders: 0, reviews: 0 };
}

assert.equal(getSectionBadgeCount(section, counts(0, 0)), 0);
assert.equal(getSectionBadgeCount(section, counts(3, 4)), 7);
assert.equal(getSectionBadgeCount(section, counts(-1, 4)), 4);
assert.equal(formatAdminMenuBadgeCount(100), "99+");
assert.equal(formatAdminMenuBadgeCount(99), "99");

assert.equal(shouldAutoOpenBadgedSection({ count: 1, previousCount: null, dismissedAtCount: null, active: false, enabled: false }), false);
assert.equal(shouldAutoOpenBadgedSection({ count: 0, previousCount: null, dismissedAtCount: null, active: true, enabled: true }), true);
assert.equal(shouldAutoOpenBadgedSection({ count: 1, previousCount: null, dismissedAtCount: null, active: false, enabled: true }), true);
assert.equal(shouldAutoOpenBadgedSection({ count: 1, previousCount: 1, dismissedAtCount: 1, active: false, enabled: true }), false);
assert.equal(shouldAutoOpenBadgedSection({ count: 2, previousCount: 1, dismissedAtCount: 1, active: false, enabled: true }), true);

let state: SidebarBadgeState = {};
state = observeSidebarBadgeCount(state, "customers", 1);
assert.deepEqual(state.customers, { lastCount: 1, dismissedAtCount: null });
state = setSidebarBadgeDismissed(state, "customers", 1, true);
assert.deepEqual(state.customers, { lastCount: 1, dismissedAtCount: 1 });
assert.equal(shouldAutoOpenBadgedSection({ count: 1, previousCount: 1, dismissedAtCount: state.customers.dismissedAtCount, active: false, enabled: true }), false);
state = observeSidebarBadgeCount(state, "customers", 2);
assert.deepEqual(state.customers, { lastCount: 2, dismissedAtCount: null });
state = setSidebarBadgeDismissed(state, "customers", 2, true);
state = setSidebarBadgeDismissed(state, "customers", 2, false);
assert.deepEqual(state.customers, { lastCount: 2, dismissedAtCount: null });
state = observeSidebarBadgeCount(state, "customers", 0);
assert.equal(state.customers, undefined);
state = observeSidebarBadgeCount(state, "customers", 1);
assert.deepEqual(state.customers, { lastCount: 1, dismissedAtCount: null });

assert.deepEqual(parseSidebarBadgeState("not-json"), {});
assert.deepEqual(parseSidebarBadgeState('{"customers":{"lastCount":7,"dismissedAtCount":7}}'), {
  customers: { lastCount: 7, dismissedAtCount: 7 }
});
assert.deepEqual(parseSidebarBadgeState('{"customers":{"lastCount":"secret","dismissedAtCount":7}}'), {});

console.log("Admin sidebar badge tests passed.");
