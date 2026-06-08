"use server";

import { requireSuperAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { defaultSiteSettings } from "@/lib/settings/site-settings";

export async function updateSiteSettings(formData: FormData) {
  await requireSuperAdmin("/admin/settings");

  const frontendSiteName =
    String(formData.get("frontendSiteName") ?? "").trim() ||
    defaultSiteSettings.frontendSiteName;
  const adminSiteName =
    String(formData.get("adminSiteName") ?? "").trim() ||
    defaultSiteSettings.adminSiteName;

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
    })
  ]);

  return {
    ok: true
  };
}
