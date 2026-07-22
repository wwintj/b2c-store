"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import type { AdminMenuCounts } from "@/lib/admin/admin-menu-counts";
import {
  findActiveAdminItemHref,
  type AdminNavSection
} from "@/lib/admin/admin-navigation";
import {
  formatAdminMenuBadgeCount,
  getSectionBadgeCount,
  observeSidebarBadgeCount,
  parseSidebarBadgeState,
  setSidebarBadgeDismissed,
  shouldAutoOpenBadgedSection,
  type SidebarBadgeState
} from "@/lib/admin/admin-sidebar-badges";

export type { AdminNavItem, AdminNavSection } from "@/lib/admin/admin-navigation";

const sidebarOpenGroupsCookieName = "b2c_admin_sidebar_open_groups";
const sidebarOpenGroupsEventName = "b2c-admin-sidebar-open-groups";
const sidebarScrollTopStorageKey = "b2c_admin_sidebar_scroll_top";
const sidebarBadgeStateStorageKey = "b2c_admin_sidebar_badge_state";
const sidebarBadgeStateEventName = "b2c-admin-sidebar-badge-state";
const sidebarScrollContainerSelector = "[data-admin-sidebar-scroll-container='true']";
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

function AdminMenuBadge({ count }: { count: number }) {
  if (count <= 0) {
    return null;
  }

  return (
    <span
      aria-label={`${Math.max(0, Math.trunc(count))} 个待处理项目`}
      className="inline-flex min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white"
    >
      {formatAdminMenuBadgeCount(count)}
    </span>
  );
}

function badgeCount(badge: keyof AdminMenuCounts | undefined, counts: AdminMenuCounts) {
  if (!badge) {
    return 0;
  }

  return counts[badge] ?? 0;
}

function uniqueValidGroupIds(groupIds: Iterable<string>, validGroupIds: Set<string>) {
  const values = new Set<string>();
  Array.from(groupIds).forEach((id) => {
    if (validGroupIds.has(id)) {
      values.add(id);
    }
  });
  return values;
}

function persistSidebarOpenGroups(groupIds: Set<string>, validGroupIds: Set<string>) {
  const values = Array.from(groupIds).filter((id) => validGroupIds.has(id));
  document.cookie = `${sidebarOpenGroupsCookieName}=${encodeURIComponent(values.join(","))}; Path=/admin; Max-Age=31536000; SameSite=Lax`;
  window.dispatchEvent(new CustomEvent<string[]>(sidebarOpenGroupsEventName, { detail: values }));
}

function readSidebarBadgeState() {
  if (typeof window === "undefined") return {};
  try {
    return parseSidebarBadgeState(window.sessionStorage.getItem(sidebarBadgeStateStorageKey));
  } catch {
    return {};
  }
}

function persistSidebarBadgeState(state: SidebarBadgeState) {
  if (typeof window === "undefined") return;

  try {
    if (Object.keys(state).length) {
      window.sessionStorage.setItem(sidebarBadgeStateStorageKey, JSON.stringify(state));
    } else {
      window.sessionStorage.removeItem(sidebarBadgeStateStorageKey);
    }
  } catch {
    // Storage can be unavailable in restricted browser modes.
  }

  window.dispatchEvent(new CustomEvent<SidebarBadgeState>(sidebarBadgeStateEventName, { detail: state }));
}

function getSidebarScrollContainer() {
  if (typeof document === "undefined") {
    return null;
  }

  return document.querySelector<HTMLElement>(sidebarScrollContainerSelector);
}

function readStoredSidebarScrollTop() {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const rawValue = window.sessionStorage.getItem(sidebarScrollTopStorageKey);
    if (!rawValue) {
      return null;
    }

    const value = Number.parseInt(rawValue, 10);
    if (!Number.isFinite(value) || value < 0) {
      return null;
    }

    return value;
  } catch {
    return null;
  }
}

function persistSidebarScrollTop(scrollTop: number) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    const safeValue = Math.max(0, Math.round(scrollTop));
    window.sessionStorage.setItem(sidebarScrollTopStorageKey, String(safeValue));
  } catch {
    // Storage can be unavailable in restricted browser modes.
  }
}

function persistCurrentSidebarScrollTop() {
  const container = getSidebarScrollContainer();
  if (!container) {
    return;
  }

  persistSidebarScrollTop(container.scrollTop);
}

function clampSidebarScrollTop(container: HTMLElement, scrollTop: number) {
  const maxScrollTop = Math.max(0, container.scrollHeight - container.clientHeight);
  return Math.min(Math.max(0, scrollTop), maxScrollTop);
}

function restoreSidebarScrollTop(scrollTop: number) {
  if (typeof window === "undefined") {
    return;
  }

  window.requestAnimationFrame(() => {
    const container = getSidebarScrollContainer();
    if (!container) {
      return;
    }

    container.scrollTop = clampSidebarScrollTop(container, scrollTop);
    persistSidebarScrollTop(container.scrollTop);
  });
}

export function AdminSidebarNav({
  sections,
  counts,
  initialOpenGroupIds = [],
  preserveScrollPosition = true
}: {
  sections: AdminNavSection[];
  counts: AdminMenuCounts;
  initialOpenGroupIds?: string[];
  preserveScrollPosition?: boolean;
}) {
  const pathname = usePathname();
  const validGroupIds = useMemo(() => new Set(sections.map((section) => section.id)), [sections]);
  const activeItemHref = useMemo(() => findActiveAdminItemHref(pathname, sections), [pathname, sections]);
  const activeGroupIds = useMemo(
    () => sections
      .filter((section) => section.items.some((item) => item.href === activeItemHref))
      .map((section) => section.id),
    [activeItemHref, sections]
  );
  const [openGroupIds, setOpenGroupIds] = useState(() => uniqueValidGroupIds(
    [...initialOpenGroupIds, ...activeGroupIds],
    validGroupIds
  ));
  const [badgeState, setBadgeState] = useState<SidebarBadgeState>({});
  const [badgeStateReady, setBadgeStateReady] = useState(false);
  const sectionBadgeCounts = useMemo(() => new Map(
    sections.map((section) => [section.id, getSectionBadgeCount(section, counts)])
  ), [counts, sections]);
  const autoOpenGroupIds = useMemo(() => {
    if (!badgeStateReady) return [];
    return sections
      .filter((section) => shouldAutoOpenBadgedSection({
        count: sectionBadgeCounts.get(section.id) ?? 0,
        previousCount: badgeState[section.id]?.lastCount ?? null,
        dismissedAtCount: badgeState[section.id]?.dismissedAtCount ?? null,
        active: activeGroupIds.includes(section.id),
        enabled: section.autoOpenWhenBadged === true
      }))
      .map((section) => section.id);
  }, [activeGroupIds, badgeState, badgeStateReady, sectionBadgeCounts, sections]);
  const openGroups = useMemo(() => uniqueValidGroupIds(
    [...openGroupIds, ...autoOpenGroupIds, ...activeGroupIds],
    validGroupIds
  ), [activeGroupIds, autoOpenGroupIds, openGroupIds, validGroupIds]);

  const toggleGroup = (section: AdminNavSection, isOpen: boolean, sectionCount: number) => {
    const previousScrollTop = preserveScrollPosition
      ? getSidebarScrollContainer()?.scrollTop ?? 0
      : null;

    const nextGroups = new Set(openGroupIds);
    if (isOpen) {
      nextGroups.delete(section.id);
    } else {
      nextGroups.add(section.id);
    }
    activeGroupIds.forEach((activeGroupId) => nextGroups.add(activeGroupId));
    const nextOpenGroupIds = uniqueValidGroupIds(nextGroups, validGroupIds);
    setOpenGroupIds(nextOpenGroupIds);
    persistSidebarOpenGroups(nextOpenGroupIds, validGroupIds);

    if (section.autoOpenWhenBadged) {
      const nextBadgeState = setSidebarBadgeDismissed(badgeState, section.id, sectionCount, isOpen);
      setBadgeState(nextBadgeState);
      persistSidebarBadgeState(nextBadgeState);
    }

    if (previousScrollTop !== null) restoreSidebarScrollTop(previousScrollTop);
  };

  useIsoLayoutEffect(() => {
    let next = readSidebarBadgeState();
    sections.forEach((section) => {
      if (!section.autoOpenWhenBadged) return;
      next = observeSidebarBadgeCount(next, section.id, sectionBadgeCounts.get(section.id) ?? 0);
    });
    setBadgeState(next);
    setBadgeStateReady(true);
    persistSidebarBadgeState(next);
  }, [sectionBadgeCounts, sections]);

  useEffect(() => {
    const syncOpenGroups = (event: Event) => {
      const detail = (event as CustomEvent<string[]>).detail;
      if (Array.isArray(detail)) {
        setOpenGroupIds(uniqueValidGroupIds(detail, validGroupIds));
      }
    };
    const syncBadgeState = (event: Event) => {
      const detail = (event as CustomEvent<SidebarBadgeState>).detail;
      if (detail) setBadgeState(detail);
    };
    window.addEventListener(sidebarOpenGroupsEventName, syncOpenGroups);
    window.addEventListener(sidebarBadgeStateEventName, syncBadgeState);
    return () => {
      window.removeEventListener(sidebarOpenGroupsEventName, syncOpenGroups);
      window.removeEventListener(sidebarBadgeStateEventName, syncBadgeState);
    };
  }, [validGroupIds]);

  useIsoLayoutEffect(() => {
    if (!preserveScrollPosition) return;
    const container = getSidebarScrollContainer();
    const storedScrollTop = readStoredSidebarScrollTop();

    if (!container || storedScrollTop === null) {
      return;
    }

    container.scrollTop = clampSidebarScrollTop(container, storedScrollTop);
  }, [preserveScrollPosition]);

  useEffect(() => {
    if (!preserveScrollPosition) return;
    const container = getSidebarScrollContainer();
    if (!container) {
      return;
    }

    let frameId: number | null = null;
    const handleScroll = () => {
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
      }

      frameId = window.requestAnimationFrame(() => {
        persistSidebarScrollTop(container.scrollTop);
        frameId = null;
      });
    };

    container.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
      }

      container.removeEventListener("scroll", handleScroll);
    };
  }, [preserveScrollPosition]);

  return (
    <div onClickCapture={preserveScrollPosition ? persistCurrentSidebarScrollTop : undefined} className="space-y-2">
      {sections.map((section) => {
        const isActiveSection = activeGroupIds.includes(section.id);
        const isOpen = openGroups.has(section.id);
        const sectionCount = sectionBadgeCounts.get(section.id) ?? 0;

        return (
          <section key={section.id} className="space-y-1">
            <button
              type="button"
              onClick={() => toggleGroup(section, isOpen, sectionCount)}
              aria-expanded={isOpen}
              className={[
                "flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide transition",
                isActiveSection
                  ? "bg-blue-50 text-blue-700"
                  : "bg-slate-50 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              ].join(" ")}
            >
              <span className="min-w-0 truncate">{section.label}</span>
              <span className="ml-2 flex shrink-0 items-center gap-2">
                <AdminMenuBadge count={sectionCount} />
                <span className="text-[10px]" aria-hidden="true">
                  {isOpen ? "▾" : "▸"}
                </span>
              </span>
            </button>
            {isOpen ? (
              <div className="space-y-1 border-l border-slate-200 pl-3">
                {section.items.map((item) => {
                  const isActiveItem = activeItemHref === item.href;
                  const itemBadgeCount = badgeCount(item.badge, counts);

                  return (
                    <a
                      key={item.href}
                      href={item.href}
                      aria-current={isActiveItem ? "page" : undefined}
                      data-admin-hard-navigation="true"
                      className={[
                        "flex items-center justify-between rounded-md px-3 py-2 text-sm transition",
                        isActiveItem
                          ? "bg-blue-600 font-medium text-white hover:bg-blue-600"
                          : "text-slate-700 hover:bg-muted hover:text-foreground"
                      ].join(" ")}
                    >
                      <span className="truncate">{item.label}</span>
                      {itemBadgeCount > 0 ? (
                        <span className="ml-2 shrink-0">
                          <AdminMenuBadge count={itemBadgeCount} />
                        </span>
                      ) : null}
                    </a>
                  );
                })}
              </div>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
