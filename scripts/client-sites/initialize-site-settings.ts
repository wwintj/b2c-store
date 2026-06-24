import { Prisma } from "@prisma/client";
import { prisma } from "../../src/lib/prisma";
import { defaultSeoSettings } from "../../src/lib/seo/seo-settings";
import { getPublicSiteDescription, getPublicSiteName, getPublicSiteUrl } from "../../src/lib/site-url";

async function createSettingIfMissing(
  key: string,
  value: Prisma.InputJsonValue,
  description: string
) {
  const existing = await prisma.systemSetting.findUnique({
    where: { key },
    select: { id: true }
  });

  if (existing) {
    return false;
  }

  await prisma.systemSetting.create({
    data: { key, value, description }
  });
  return true;
}

async function main() {
  const siteName = getPublicSiteName();
  const siteUrl = getPublicSiteUrl();
  const description = getPublicSiteDescription(siteName);
  const seoSettings = {
    ...defaultSeoSettings,
    siteUrl,
    defaultTitle: siteName,
    defaultDescription: description
  } satisfies Prisma.InputJsonObject;

  const results = await Promise.all([
    createSettingIfMissing("frontend_site_name", siteName, "Frontend website title."),
    createSettingIfMissing("admin_site_name", `${siteName} Admin`, "Admin system title."),
    createSettingIfMissing(
      "home_seo_settings",
      {
        focusKeyword: "",
        title: siteName,
        permalink: "/",
        description
      },
      "Homepage SEO settings."
    ),
    createSettingIfMissing(
      "seo.settings",
      seoSettings,
      "Controls storefront SEO metadata, sitemap, robots, and noindex defaults."
    )
  ]);

  console.log(`Site settings ready for ${siteName} (${siteUrl}).`);
  console.log(`Created ${results.filter(Boolean).length} missing setting(s); existing settings were preserved.`);
}

main()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error(`Failed to initialize site settings: ${message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
