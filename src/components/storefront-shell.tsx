import Link from "next/link";
import { getLocale } from "next-intl/server";
import { ShoppingCart, User } from "lucide-react";
import { CountryCurrencySelector } from "@/components/country-currency-selector";
import { HeaderSearchForm } from "@/components/header-search-form";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/routing";
import { getSiteSettings, type FooterLink } from "@/lib/settings/site-settings";

const storefrontNavigationHrefs = new Set([
  "/products",
  "/about-us",
  "/blog",
  "/contact-us"
]);

const storefrontContainerClassName =
  "mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8";

function getNavigationLabel(locale: Locale, labelZh: string, labelEn: string) {
  return locale === "zh" ? labelZh : labelEn;
}

function isExternalHref(href: string) {
  return href.startsWith("http://") || href.startsWith("https://");
}

function FooterLinks({ title, links }: { title: string; links: FooterLink[] }) {
  return (
    <div className="min-w-0">
      <h3 className="text-sm font-semibold">{title}</h3>
      <nav className="mt-3 space-y-2 text-sm text-muted-foreground">
        {links.map((link) => (
          <a
            key={`${link.label}-${link.href}`}
            href={link.href}
            target={isExternalHref(link.href) ? "_blank" : undefined}
            rel={isExternalHref(link.href) ? "noopener noreferrer" : undefined}
            className="block break-words hover:text-foreground"
          >
            {link.label}
          </a>
        ))}
      </nav>
    </div>
  );
}

export async function StorefrontShell({
  children
}: {
  children: React.ReactNode;
}) {
  const locale = (await getLocale()) as Locale;
  const settings = await getSiteSettings();
  const footer = settings.footerSettings;
  const searchPlaceholder =
    locale === "zh" ? "搜索产品或文章" : "Search products or blog posts";
  const navigationItems = settings.headerNavigationItems
    .filter((item) => item.enabled && storefrontNavigationHrefs.has(item.href))
    .sort((left, right) => left.sortOrder - right.sortOrder);

  return (
    <div className="min-h-screen overflow-x-hidden">
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div
          className={`${storefrontContainerClassName} grid min-h-20 grid-cols-[minmax(0,1fr)_auto] gap-3 py-3 lg:grid-cols-[minmax(360px,1fr)_420px_minmax(220px,auto)] lg:items-center`}
        >
          <div className="col-start-1 row-start-1 flex min-w-0 flex-wrap items-center gap-x-5 gap-y-2 lg:col-auto lg:row-auto">
            <Link href="/" className="min-w-0 truncate text-lg font-semibold sm:max-w-none">
              {settings.frontendSiteName}
            </Link>
            <nav className="flex max-w-full items-center gap-x-5 overflow-x-auto whitespace-nowrap text-sm text-muted-foreground [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {navigationItems.map((item) => (
                <Link key={`${item.href}-${item.sortOrder}`} href={item.href}>
                  {getNavigationLabel(locale, item.labelZh, item.labelEn)}
                </Link>
              ))}
            </nav>
          </div>

          <div className="col-span-2 min-w-0 lg:col-span-1 lg:w-[420px] lg:min-w-[420px] lg:max-w-[420px]">
            <HeaderSearchForm
              placeholder={searchPlaceholder}
              className="w-full lg:w-[420px] lg:min-w-[420px] lg:max-w-[420px]"
            />
          </div>

          <div className="col-start-2 row-start-1 flex w-[216px] min-w-[216px] shrink-0 items-center justify-end gap-2 justify-self-end lg:col-auto lg:row-auto lg:w-[220px] lg:min-w-[220px]">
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

      <main className={storefrontContainerClassName}>{children}</main>

      <footer className="mt-12 border-t bg-muted/30">
        <div
          className={`${storefrontContainerClassName} grid gap-8 py-10 md:grid-cols-[minmax(0,1.4fr)_1fr_1fr]`}
        >
          <div className="min-w-0 space-y-3">
            <h2 className="text-lg font-semibold">{footer.companyName}</h2>
            {footer.description ? (
              <p className="max-w-xl text-sm text-muted-foreground">
                {footer.description}
              </p>
            ) : null}
            <div className="space-y-1 break-words text-sm text-muted-foreground">
              {footer.contactEmail ? <p>{footer.contactEmail}</p> : null}
              {footer.phone ? <p>{footer.phone}</p> : null}
              {footer.address ? <p>{footer.address}</p> : null}
            </div>
            {footer.socialLinks.length ? (
              <div className="flex flex-wrap gap-3 text-sm">
                {footer.socialLinks.map((link) => (
                  <a
                    key={`${link.label}-${link.href}`}
                    href={link.href}
                    target={isExternalHref(link.href) ? "_blank" : undefined}
                    rel={isExternalHref(link.href) ? "noopener noreferrer" : undefined}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    {link.label}
                  </a>
                ))}
              </div>
            ) : null}
          </div>
          <FooterLinks title={footer.column1Title} links={footer.column1Links} />
          <FooterLinks title={footer.column2Title} links={footer.column2Links} />
        </div>
        <div className="border-t py-4">
          <p className={`${storefrontContainerClassName} text-xs text-muted-foreground`}>
            {footer.copyright}
          </p>
        </div>
      </footer>
    </div>
  );
}
