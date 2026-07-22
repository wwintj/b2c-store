import { prisma } from "@/lib/prisma";
import {
  defaultSiteTimeZone,
  normalizeSiteTimeZone,
  siteTimeZoneLabel,
  siteTimeZoneSettingKey
} from "@/lib/site-time-zone";

export async function getAdminTimeZone() {
  const setting = await prisma.systemSetting.findUnique({
    where: { key: siteTimeZoneSettingKey },
    select: { value: true }
  });
  const value = typeof setting?.value === "string" ? setting.value : defaultSiteTimeZone;
  return normalizeSiteTimeZone(value);
}

export function formatAdminDate(value: Date, timeZone: string, includeSeconds = false) {
  return new Intl.DateTimeFormat("zh-CN", {
    dateStyle: "medium",
    timeStyle: includeSeconds ? "medium" : "short",
    timeZone: normalizeSiteTimeZone(timeZone)
  }).format(value);
}

export function adminTimeZoneDescription(timeZone: string) {
  return `管理员时间：${siteTimeZoneLabel(timeZone)}（${normalizeSiteTimeZone(timeZone)}）`;
}
