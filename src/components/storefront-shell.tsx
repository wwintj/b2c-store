import Link from "next/link";
import { getLocale } from "next-intl/server";
import { ShoppingCart, User } from "lucide-react";
import { CountryCurrencySelector } from "@/components/country-currency-selector";
import { HeaderSearchForm } from "@/components/header-search-form";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/routing";
import { getSiteSettings, type FooterLink } from "@/lib/settings/site-settings";

function getNavigationLabel(locale: Locale, labelZh: string, labelEn: string) {
  return locale === "zh" ? labelZh : labelEn;
}

function isExternalHref(href: string) {
  return href.startsWith("http://") || href.startsWith("https://");
}

function FooterLinks({ title, links }: { title: string; links: FooterLink[] }) {
  return (
    <div>
      <h3 className="text-sm font-semibold">{title}</h3>
      <nav className="mt-3 space-y-2 text-sm text-muted-foreground">
        {links.map((link) => (
          <a
            key={`${link.label}-${link.href}`}
            href={link.href}
            target={isExternalHref(link.href) ? "_blank" : undefined}
            rel={isExternalHref(link.href) ? "noopener noreferrer" : undefined}
            className="block hover:text-foreground"
          >
            {link.label}
          </a>
        ))}
      </nav>
    </div>
  );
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
  const footer = settings.footerSettings;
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
      <footer className="mt-12 border-t bg-muted/30">
        <div className="container grid gap-8 py-10 md:grid-cols-[minmax(0,1.4fr)_1fr_1fr]">
          <div className="space-y-3">
            <h2 className="text-lg font-semibold">{footer.companyName}</h2>
            {footer.description ? (
              <p className="max-w-xl text-sm text-muted-foreground">{footer.description}</p>
            ) : null}
            <div className="space-y-1 text-sm text-muted-foreground">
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
          <p className="container text-xs text-muted-foreground">{footer.copyright}</p>
        </div>
      </footer>
    </div>
  );
}
