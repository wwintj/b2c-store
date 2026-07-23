import { getTranslations } from "next-intl/server";
import { AdminShell } from "@/components/admin-shell";
import { HomepageContentForm } from "@/components/admin/homepage-content-form";
import { localePathFor } from "@/i18n/locale-detection";
import { routing, type Locale } from "@/i18n/routing";
import { requireSuperAdmin } from "@/lib/auth/guards";
import type { HomepageContentLocale } from "@/lib/homepage-content";
import { getAiLocalizationSettings } from "@/lib/settings/ai-localization-settings";
import {
  getHomepageContentSettings,
  resolveHomepageContentLocale
} from "@/lib/settings/homepage-content-settings";
import { getSiteLanguageSettings } from "@/lib/settings/site-language-settings";

async function getStaticHomepageFallback(locale: Locale): Promise<HomepageContentLocale> {
  const t = await getTranslations({ locale, namespace: "home" });
  return {
    heroEyebrow: t("eyebrow"),
    heroTitle: t("title"),
    heroDescription: t("description"),
    browseProductsButton: t("browseProducts"),
    contactButton: t("contactButton"),
    featuredProductsEyebrow: t("featuredProductsEyebrow"),
    featuredProductsTitle: t("featuredProducts"),
    viewAllProductsButton: t("viewAllProducts"),
    blogEyebrow: t("blogEyebrow"),
    featuredBlogTitle: t("featuredBlog"),
    latestBlogTitle: t("latestBlog"),
    viewAllArticlesButton: t("viewAllArticles"),
    servicesEyebrow: t("servicesEyebrow"),
    servicesTitle: t("services"),
    servicesDescription: t("servicesDescription"),
    viewServiceButton: t("viewService"),
    contactCtaTitle: t("contactTitle"),
    contactCtaDescription: t("contactDescription"),
    contactCtaButton: t("contactButton")
  };
}

export default async function AdminHomepageContentPage() {
  await requireSuperAdmin("/admin/content/home");
  const [settings, aiSettings, languageSettings, staticFallbackEntries] = await Promise.all([
    getHomepageContentSettings(),
    getAiLocalizationSettings(),
    getSiteLanguageSettings(),
    Promise.all(
      routing.locales.map(async (locale) => [locale, await getStaticHomepageFallback(locale)] as const)
    )
  ]);
  const staticFallbacks = Object.fromEntries(staticFallbackEntries) as Record<Locale, HomepageContentLocale>;
  const fallbacks = Object.fromEntries(
    routing.locales.map((locale) => [
      locale,
      resolveHomepageContentLocale(settings, locale, staticFallbacks[locale])
    ])
  ) as Record<Locale, HomepageContentLocale>;

  return (
    <AdminShell
      title="首页"
      description="管理首页实际展示的六语言文案和区块状态。"
      callbackUrl="/admin/content/home"
    >
      <HomepageContentForm
        settings={settings}
        fallbacks={fallbacks}
        aiStatus={{
          enabled: aiSettings.deepseek.enabled,
          hasApiKey: Boolean(aiSettings.deepseek.apiKey),
          model: aiSettings.deepseek.model
        }}
        storefrontHref={localePathFor("/", languageSettings.defaultLocale)}
      />
    </AdminShell>
  );
}
