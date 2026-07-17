"use client";

import { usePathname } from "next/navigation";
import { useMemo } from "react";
import type { AdminMenuCounts } from "@/lib/admin/admin-menu-counts";

export type AdminNavItem = {
  href: string;
  label: string;
  badge?: keyof AdminMenuCounts;
};

export type AdminNavSection = {
  id: string;
  label: string;
  items: AdminNavItem[];
};

function AdminMenuBadge({ count }: { count: number }) {
  if (count <= 0) {
    return null;
  }

  return (
    <span className="ml-2 inline-flex min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
      {count > 99 ? "99+" : count}
    </span>
  );
}

function badgeCount(badge: keyof AdminMenuCounts | undefined, counts: AdminMenuCounts) {
  if (!badge) {
    return 0;
  }

  return counts[badge] ?? 0;
}

function isActivePath(pathname: string, href: string) {
  if (href === "/admin") {
    return pathname === href;
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

function findActiveItemHref(pathname: string, sections: AdminNavSection[]) {
  const matchingItems = sections
    .flatMap((section) => section.items)
    .filter((item) => isActivePath(pathname, item.href))
    .sort((a, b) => b.href.length - a.href.length);

  return matchingItems[0]?.href ?? null;
}

export function AdminSidebarNav({
  sections,
  counts
}: {
  sections: AdminNavSection[];
  counts: AdminMenuCounts;
}) {
  const pathname = usePathname();
  const activeItemHref = useMemo(() => findActiveItemHref(pathname, sections), [pathname, sections]);
  const activeGroupIds = useMemo(
    () => sections
      .filter((section) => section.items.some((item) => item.href === activeItemHref))
      .map((section) => section.id),
    [activeItemHref, sections]
  );

  return (
    <div className="space-y-2">
      {sections.map((section) => {
        const isActiveSection = activeGroupIds.includes(section.id);

        return (
          <section key={section.id} className="space-y-1">
            <div
              className={[
                "rounded-md px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide",
                isActiveSection
                  ? "bg-blue-50 text-blue-700"
                  : "bg-slate-50 text-slate-500"
              ].join(" ")}
            >
              {section.label}
            </div>
            <div className="space-y-1 border-l border-slate-200 pl-3">
              {section.items.map((item) => {
                const isActiveItem = activeItemHref === item.href;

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
                    <AdminMenuBadge count={badgeCount(item.badge, counts)} />
                  </a>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
