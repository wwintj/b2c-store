import type { MetadataRoute } from "next";
import { buildRobotsFile } from "@/lib/seo/robots-policy";
import { getSeoSettings } from "@/lib/seo/seo-settings";
import { getSiteLanguageSettings } from "@/lib/settings/site-language-settings";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const [settings, languageSettings] = await Promise.all([
    getSeoSettings(),
    getSiteLanguageSettings()
  ]);
  return buildRobotsFile(settings, languageSettings.enabledLocales);
}
