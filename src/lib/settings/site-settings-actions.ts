"use server";

import { requireSuperAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import {
  defaultHeaderNavigationItems,
  defaultSiteSettings,
  type HeaderNavigationItem
} from "@/lib/settings/site-settings";

function normalizeNavigationItems(raw: string | null) {
  if (!raw) {
    return defaultHeaderNavigationItems;
  }

  try {
    const parsed = JSON.parse(raw);

    if (!Array.isArray(parsed)) {
      return defaultHeaderNavigationItems;
    }

    const items = parsed
      .map((item) => {
        if (!item || typeof item !== "object" || Array.isArray(item)) {
          return null;
        }

        const record = item as Record<string, unknown>;
        const labelZh = String(record.labelZh ?? "").trim();
        const labelEn = String(record.labelEn ?? "").trim();
        const href = String(record.href ?? "").trim();

        if (!labelZh || !labelEn || !href.startsWith("/")) {
          return null;
        }

        return {
          labelZh,
          labelEn,
          href,
          enabled: Boolean(record.enabled),
          sortOrder: Number.isFinite(Number(record.sortOrder))
            ? Number(record.sortOrder)
            : 100
        };
      })
      .filter((item): item is HeaderNavigationItem => Boolean(item))
      .sort((left, right) => left.sortOrder - right.sortOrder);

    return items.length > 0 ? items : defaultHeaderNavigationItems;
  } catch {
    return defaultHeaderNavigationItems;
  }
}

export async function updateSiteSettings(formData: FormData) {
  await requireSuperAdmin("/admin/settings");

  const frontendSiteName =
    String(formData.get("frontendSiteName") ?? "").trim() ||
    defaultSiteSettings.frontendSiteName;
  const adminSiteName =
    String(formData.get("adminSiteName") ?? "").trim() ||
    defaultSiteSettings.adminSiteName;
  const headerNavigationItems = normalizeNavigationItems(
    typeof formData.get("headerNavigationItems") === "string"
      ? String(formData.get("headerNavigationItems"))
      : null
  );

  await prisma.$transaction([
    prisma.systemSetting.upsert({
      where: {
        key: "frontend_site_name"
      },
      update: {
        value: frontendSiteName,
        description: "Frontend website title."
      },
      create: {
        key: "frontend_site_name",
        value: frontendSiteName,
        description: "Frontend website title."
      }
    }),
    prisma.systemSetting.upsert({
      where: {
        key: "admin_site_name"
      },
      update: {
        value: adminSiteName,
        description: "Admin system title."
      },
      create: {
        key: "admin_site_name",
        value: adminSiteName,
        description: "Admin system title."
      }
    }),
    prisma.systemSetting.upsert({
      where: {
        key: "header_navigation_items"
      },
      update: {
        value: headerNavigationItems,
        description: "Frontend header navigation items."
      },
      create: {
        key: "header_navigation_items",
        value: headerNavigationItems,
        description: "Frontend header navigation items."
      }
    })
  ]);

  return {
    ok: true
  };
}
