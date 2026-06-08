import Link from "next/link";
import { getLocale } from "next-intl/server";
import { ShoppingCart, User } from "lucide-react";
import { CountryCurrencySelector } from "@/components/country-currency-selector";
import { HeaderSearchForm } from "@/components/header-search-form";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/routing";
import { getSiteSettings } from "@/lib/settings/site-settings";

function getNavigationLabel(locale: Locale, labelZh: string, labelEn: string) {
  return locale === "zh" ? labelZh : labelEn;
}

const storefrontNavigationHrefs = new Set([
  "/products",
  "/about-us",
  "/blog",
  "/contact-us"
]);

export async function StorefrontShell({
  children
}: {
  children: React.ReactNode;
}) {
  const locale = (await getLocale()) as Locale;
  const settings = await getSiteSettings();
  const searchPlaceholder =
    locale === "zh" ? "搜索产品或文章" : "Search products or blog posts";
  const navigationItems = settings.headerNavigationItems
    .filter((item) => item.enabled && storefrontNavigationHrefs.has(item.href))
    .sort((left, right) => left.sortOrder - right.sortOrder);

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="container grid min-h-16 gap-3 py-3 lg:grid-cols-[minmax(0,1fr)_380px_auto] lg:items-center">
          <div className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-2">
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
          </div>
          <div className="min-w-0 lg:w-[380px]">
            <HeaderSearchForm placeholder={searchPlaceholder} />
          </div>
          <div className="flex shrink-0 items-center gap-2 lg:justify-end">
            <CountryCurrencySelector />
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
