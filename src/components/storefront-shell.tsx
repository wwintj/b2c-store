import Link from "next/link";
import Image from "next/image";
import { getLocale } from "next-intl/server";
import { ShoppingCart, User } from "lucide-react";
import { HeaderSearchForm } from "@/components/header-search-form";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/routing";
import { getSiteSettings } from "@/lib/settings/site-settings";

const localeDisplay: Record<Locale, { flag: string; currency: string }> = {
  zh: { flag: "/flags/cn.svg", currency: "¥" },
  en: { flag: "/flags/us.svg", currency: "$" },
  es: { flag: "/flags/es.svg", currency: "€" },
  fr: { flag: "/flags/fr.svg", currency: "€" },
  ru: { flag: "/flags/ru.svg", currency: "₽" },
  ar: { flag: "/flags/sa.svg", currency: "ر.س" }
};

function getNavigationLabel(locale: Locale, labelZh: string, labelEn: string) {
  return locale === "zh" ? labelZh : labelEn;
}

export async function StorefrontShell({
  children
}: {
  children: React.ReactNode;
}) {
  const locale = (await getLocale()) as Locale;
  const settings = await getSiteSettings();
  const display = localeDisplay[locale] ?? localeDisplay.en;
  const searchPlaceholder =
    locale === "zh" ? "搜索产品或文章" : "Search products or blog posts";
  const navigationItems = settings.headerNavigationItems
    .filter((item) => item.enabled)
    .sort((left, right) => left.sortOrder - right.sortOrder);

  return (
    <div className="min-h-screen">
      <header className="border-b bg-background">
        <div className="container flex min-h-16 flex-wrap items-center gap-3 py-3">
          <Link href="/" className="shrink-0 text-lg font-semibold">
            {settings.frontendSiteName}
          </Link>
          <nav className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
            {navigationItems.map((item) => (
              <Link key={`${item.href}-${item.sortOrder}`} href={item.href}>
                {getNavigationLabel(locale, item.labelZh, item.labelEn)}
              </Link>
            ))}
          </nav>
          <HeaderSearchForm placeholder={searchPlaceholder} />
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <div
              className="flex h-9 items-center gap-2 rounded-md border px-2 text-sm"
              aria-label="Locale and currency"
            >
              <Image
                src={display.flag}
                alt=""
                width={24}
                height={16}
                className="h-4 w-6 rounded-sm object-cover"
              />
              <span>{display.currency}</span>
            </div>
            <Button asChild variant="ghost" size="icon">
              <Link href="/login" aria-label="Login">
                <User className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="ghost" size="icon">
              <Link href="/cart" aria-label="Cart">
                <ShoppingCart className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </header>
      <main className="container">{children}</main>
    </div>
  );
}
