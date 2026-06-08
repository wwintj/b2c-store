import { unstable_noStore as noStore } from "next/cache";
import { prisma } from "@/lib/prisma";

export const defaultSiteSettings = {
  frontendSiteName: "B2C Store",
  adminSiteName: "B2C后台"
};

type SiteSettingKey = "frontend_site_name" | "admin_site_name";

function readJsonString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

async function getSettingValue(key: SiteSettingKey) {
  const setting = await prisma.systemSetting.findUnique({
    where: {
      key
    }
  });

  return readJsonString(setting?.value);
}

export async function getSiteSettings() {
  noStore();

  try {
    const [frontendSiteName, adminSiteName] = await Promise.all([
      getSettingValue("frontend_site_name"),
      getSettingValue("admin_site_name")
    ]);

    return {
      frontendSiteName: frontendSiteName ?? defaultSiteSettings.frontendSiteName,
      adminSiteName: adminSiteName ?? defaultSiteSettings.adminSiteName
    };
  } catch {
    return defaultSiteSettings;
  }
}
