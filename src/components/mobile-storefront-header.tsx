"use client";

import Link from "next/link";
import { Menu, Search, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { AccountMenuItem } from "@/components/account-menu";
import { HeaderSearchForm } from "@/components/header-search-form";
import { RegionPreferenceSelector, type RegionPreferenceLabels } from "@/components/region-preference-selector";
import { CartHeaderButton } from "@/components/site-cart";
import { SiteContainer } from "@/components/site-container";
import { StorefrontBrand } from "@/components/storefront-brand";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/routing";
import type { StorefrontNavigationItem } from "@/lib/storefront-navigation";
import type { CurrencyCode } from "@/lib/currency";

export function MobileStorefrontHeader({
  locale,
  siteName,
  brandLogoUrl,
  brandAlt,
  brandText,
  showLanguageShortcut,
  homeHref,
  navigationItems,
  searchPlaceholder,
  searchLabel,
  menuLabel,
  closeLabel,
  navigationLabel,
  accountSectionLabel,
  regionPreferenceLabels,
  cartEnabled,
  cartLabel,
  cartHref,
  accountItems,
  loginHref,
  loginLabel,
  enabledCurrencies,
  enabledLocales,
  defaultCurrency,
  currentCurrency,
  alternateLocalePaths
}: {
  locale: Locale;
  siteName: string;
  brandLogoUrl: string;
  brandAlt: string;
  brandText: string;
  showLanguageShortcut: boolean;
  homeHref: string;
  navigationItems: StorefrontNavigationItem[];
  searchPlaceholder: string;
  searchLabel: string;
  menuLabel: string;
  closeLabel: string;
  navigationLabel: string;
  accountSectionLabel: string;
  regionPreferenceLabels: RegionPreferenceLabels;
  cartEnabled: boolean;
  cartLabel: string;
  cartHref: string;
  accountItems: AccountMenuItem[];
  loginHref?: string;
  loginLabel: string;
  enabledCurrencies: CurrencyCode[];
  enabledLocales: Locale[];
  defaultCurrency: CurrencyCode;
  currentCurrency: CurrencyCode;
  alternateLocalePaths?: Partial<Record<Locale, string>>;
}) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [menuOpen]);

  useEffect(() => {
    setMenuOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen && !searchOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        setSearchOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen, searchOpen]);

  const links = navigationItems;
  const showLanguageSelector = enabledLocales.length > 1;
  const isActive = (href: string) => href === homeHref ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  return <div className="relative lg:hidden">
    <SiteContainer className="flex h-16 items-center justify-between gap-2">
      <Link href={homeHref} className="flex min-w-0 max-w-[140px] flex-1 items-center overflow-hidden text-base font-semibold">
        <StorefrontBrand logoUrl={brandLogoUrl} alt={brandAlt} fallbackText={brandText} mobile />
      </Link>
      <div className="flex shrink-0 items-center gap-1">
        <Button type="button" size="icon" variant="ghost" aria-label={searchLabel} aria-expanded={searchOpen} onClick={() => { setSearchOpen((current) => !current); setMenuOpen(false); }}><Search className="h-5 w-5" /></Button>
        {cartEnabled ? <CartHeaderButton label={cartLabel} /> : null}
        {showLanguageShortcut && showLanguageSelector ? <RegionPreferenceSelector mode="compact" locale={locale} enabledCurrencies={enabledCurrencies} enabledLocales={enabledLocales} defaultCurrency={defaultCurrency} currentCurrency={currentCurrency} labels={regionPreferenceLabels} alternateLocalePaths={alternateLocalePaths} /> : null}
        <Button type="button" size="icon" variant="ghost" aria-label={menuLabel} aria-expanded={menuOpen} onClick={() => { setMenuOpen(true); setSearchOpen(false); }}><Menu className="h-5 w-5" /></Button>
      </div>
    </SiteContainer>

    {searchOpen ? <div className="absolute inset-x-0 top-full border-b bg-background p-3 shadow-lg"><SiteContainer><HeaderSearchForm placeholder={searchPlaceholder} locale={locale} onNavigate={() => setSearchOpen(false)} /></SiteContainer></div> : null}

    {menuOpen && typeof document !== "undefined" ? createPortal(<div className="fixed inset-0 z-[90] bg-black/45" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setMenuOpen(false); }}>
      <aside role="dialog" aria-modal="true" aria-label={menuLabel} className="fixed inset-y-0 end-0 z-[91] flex h-dvh max-h-dvh w-[min(92vw,380px)] max-w-full flex-col overflow-x-hidden bg-background shadow-2xl">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b p-4"><span className="min-w-0 truncate font-semibold">{siteName}</span><Button type="button" size="icon" variant="ghost" aria-label={closeLabel} onClick={() => setMenuOpen(false)}><X className="h-5 w-5" /></Button></header>
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overflow-x-hidden overscroll-contain p-4">
          <section className="space-y-2">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{navigationLabel}</h2>
            <nav className="space-y-1">{links.map((item) => <Link key={item.href} href={item.href} onClick={() => setMenuOpen(false)} className={`block break-words rounded-md px-3 py-3 text-sm ${isActive(item.href) ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted"}`}>{item.label}</Link>)}</nav>
          </section>

          {showLanguageSelector ? <section className="space-y-2 border-t pt-5">
            <RegionPreferenceSelector mode="panel" locale={locale} enabledCurrencies={enabledCurrencies} enabledLocales={enabledLocales} defaultCurrency={defaultCurrency} currentCurrency={currentCurrency} labels={regionPreferenceLabels} alternateLocalePaths={alternateLocalePaths} />
          </section> : null}

          <section className="space-y-2 border-t pt-5">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{accountSectionLabel}</h2>
            {accountItems.length ? <div className="space-y-1">{accountItems.map((item) => <Link key={item.href} href={item.href} onClick={() => setMenuOpen(false)} className={`flex items-center justify-between rounded-md px-3 py-3 text-sm hover:bg-muted ${item.highlight ? "font-semibold text-primary" : ""}`}><span>{item.label}</span>{item.badge ? <span className="rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">{item.badge}</span> : null}</Link>)}</div> : loginHref ? <Button asChild className="w-full"><Link href={loginHref} onClick={() => setMenuOpen(false)}>{loginLabel}</Link></Button> : null}
          </section>

          {cartEnabled ? <section className="border-t pt-5"><Button asChild variant="outline" className="w-full"><Link href={cartHref} onClick={() => setMenuOpen(false)}>{cartLabel}</Link></Button></section> : null}
        </div>
      </aside>
    </div>, document.body) : null}
  </div>;
}
