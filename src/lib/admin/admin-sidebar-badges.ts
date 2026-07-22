import type { AdminMenuCounts } from "@/lib/admin/admin-menu-counts";
import type { AdminNavSection } from "@/lib/admin/admin-navigation";

export type SidebarBadgeEntry = {
  lastCount: number;
  dismissedAtCount: number | null;
};

export type SidebarBadgeState = Record<string, SidebarBadgeEntry>;

export type SidebarBadgeObservation = {
  count: number;
  previousCount: number | null;
  dismissedAtCount: number | null;
  active: boolean;
  enabled: boolean;
};

function safeCount(value: unknown) {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, Math.trunc(value))
    : 0;
}

export function getSectionBadgeCount(section: AdminNavSection, counts: AdminMenuCounts) {
  return (section.badgeKeys ?? []).reduce(
    (total, key) => total + safeCount(counts[key]),
    0
  );
}

export function formatAdminMenuBadgeCount(count: number) {
  const value = safeCount(count);
  return value > 99 ? "99+" : String(value);
}

export function shouldAutoOpenBadgedSection(observation: SidebarBadgeObservation) {
  if (!observation.enabled) return false;
  if (observation.active) return true;
  if (observation.count <= 0) return false;
  if (observation.dismissedAtCount === observation.count) return false;
  if (observation.previousCount === null) return true;
  if (observation.count > observation.previousCount) return true;
  return observation.dismissedAtCount === null;
}

export function observeSidebarBadgeCount(
  state: SidebarBadgeState,
  sectionId: string,
  count: number
): SidebarBadgeState {
  const safeValue = safeCount(count);
  const next = { ...state };
  const previous = state[sectionId];

  if (safeValue <= 0) {
    delete next[sectionId];
    return next;
  }

  next[sectionId] = {
    lastCount: safeValue,
    dismissedAtCount: previous && safeValue <= previous.lastCount && previous.dismissedAtCount !== null
      ? safeValue
      : null
  };
  return next;
}

export function setSidebarBadgeDismissed(
  state: SidebarBadgeState,
  sectionId: string,
  count: number,
  dismissed: boolean
): SidebarBadgeState {
  const safeValue = safeCount(count);
  if (safeValue <= 0) return observeSidebarBadgeCount(state, sectionId, 0);

  return {
    ...state,
    [sectionId]: {
      lastCount: safeValue,
      dismissedAtCount: dismissed ? safeValue : null
    }
  };
}

export function parseSidebarBadgeState(rawValue: string | null): SidebarBadgeState {
  if (!rawValue) return {};

  try {
    const parsed = JSON.parse(rawValue) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};

    return Object.entries(parsed).reduce<SidebarBadgeState>((state, [sectionId, value]) => {
      if (!value || typeof value !== "object" || Array.isArray(value)) return state;
      const entry = value as Record<string, unknown>;
      const lastCount = safeCount(entry.lastCount);
      const dismissedAtCount = entry.dismissedAtCount === null
        ? null
        : safeCount(entry.dismissedAtCount);
      if (lastCount <= 0) return state;
      state[sectionId] = {
        lastCount,
        dismissedAtCount: dismissedAtCount && dismissedAtCount <= lastCount
          ? dismissedAtCount
          : null
      };
      return state;
    }, {});
  } catch {
    return {};
  }
}
