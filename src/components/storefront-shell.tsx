import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ShoppingCart, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { routing, type Locale } from "@/i18n/routing";
import { getSiteSettings } from "@/lib/settings/site-settings";

const localeLabels: Record<Locale, string> = {
  zh: "🇨🇳 中文",
  en: "🇺🇸 EN",
  es: "🇪🇸 ES",
  fr: "🇫🇷 FR",
  ru: "🇷🇺 RU",
  ar: "🇸🇦 AR"
};

export async function StorefrontShell({
  children
}: {
  children: React.ReactNode;
}) {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("nav");
  const settings = await getSiteSettings();

  return (
    <div className="min-h-screen">
      <header className="border-b bg-background">
        <div className="container flex h-16 items-center justify-between gap-4">
          <Link href={`/${locale}`} className="text-lg font-semibold">
            {settings.frontendSiteName}
          </Link>
          <nav className="hidden items-center gap-5 text-sm text-muted-foreground md:flex">
            <Link href={`/${locale}/products`}>{t("products")}</Link>
            <Link href={`/${locale}/checkout`}>{t("checkout")}</Link>
            <Link href={`/${locale}/account/orders`}>{t("orders")}</Link>
          </nav>
          <div className="flex items-center gap-2">
            <select
              aria-label={t("language")}
              defaultValue={locale}
              className="h-9 rounded-md border bg-background px-2 text-sm"
            >
              {routing.locales.map((item) => (
                <option key={item} value={item}>
                  {localeLabels[item]}
                </option>
              ))}
            </select>
            <Button asChild variant="ghost" size="icon">
              <Link href={`/${locale}/cart`} aria-label={t("cart")}>
                <ShoppingCart className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href={`/${locale}/login`}>
                <UserRound className="mr-2 h-4 w-4" />
                {t("login")}
              </Link>
            </Button>
          </div>
        </div>
      </header>
      <main className="container">{children}</main>
    </div>
  );
}
