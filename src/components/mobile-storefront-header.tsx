"use client";

import Link from "next/link";
import { Check, Menu, Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { AccountMenuItem } from "@/components/account-menu";
import { CountryCurrencySelector } from "@/components/country-currency-selector";
import { HeaderSearchForm } from "@/components/header-search-form";
import { CartHeaderButton } from "@/components/site-cart";
import { SiteContainer } from "@/components/site-container";
import { StorefrontBrand } from "@/components/storefront-brand";
import { Button } from "@/components/ui/button";
import { localePathFor } from "@/i18n/locale-detection";
import { localeCookieName, type Locale } from "@/i18n/routing";
import type { StorefrontNavigationItem } from "@/lib/storefront-navigation";
import type { CurrencyCode } from "@/lib/currency";

const mobileLocaleOptions: Array<{
  locale: Locale;
  label: string;
}> = [
  { locale: "zh", label: "中文" }, { locale: "en", label: "English" }, { locale: "es", label: "Español" },
  { locale: "fr", label: "Français" }, { locale: "ru", label: "Русский" }, { locale: "ar", label: "العربية" }
];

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
  languageLabel,
  regionCurrencyLabel,
  cartEnabled,
  cartLabel,
  cartHref,
  accountItems,
  loginHref,
  loginLabel,
  enabledCurrencies,
  currentCurrency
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
  languageLabel: string;
  regionCurrencyLabel: string;
  cartEnabled: boolean;
  cartLabel: string;
  cartHref: string;
  accountItems: AccountMenuItem[];
  loginHref?: string;
  loginLabel: string;
  enabledCurrencies: CurrencyCode[];
  currentCurrency: CurrencyCode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [languageOpen, setLanguageOpen] = useState(false);
  const languagePickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [menuOpen]);

  useEffect(() => {
    setMenuOpen(false);
    setSearchOpen(false);
    setLanguageOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen && !searchOpen && !languageOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        setSearchOpen(false);
        setLanguageOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [languageOpen, menuOpen, searchOpen]);

  useEffect(() => {
    if (!languageOpen) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!languagePickerRef.current?.contains(event.target as Node)) {
        setLanguageOpen(false);
      }
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, [languageOpen]);

  const links = navigationItems;
  const isActive = (href: string) => href === homeHref ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  function changeLocale(nextLocale: Locale) {
    document.cookie = `${localeCookieName}=${nextLocale}; path=/; max-age=31536000; samesite=lax`;
    const nextPathname = localePathFor(pathname, nextLocale);
    const query = searchParams.toString();
    setMenuOpen(false);
    setLanguageOpen(false);
    router.push(query ? `${nextPathname}?${query}` : nextPathname);
    router.refresh();
  }

  const localeShortLabel: Record<Locale, string> = {
    zh: "中",
    en: "EN",
    es: "ES",
    fr: "FR",
    ru: "RU",
    ar: "AR"
  };

  return <div className="relative lg:hidden">
    <SiteContainer className="flex h-16 items-center justify-between gap-2">
      <Link href={homeHref} className="flex min-w-0 max-w-[140px] flex-1 items-center overflow-hidden text-base font-semibold">
        <StorefrontBrand logoUrl={brandLogoUrl} alt={brandAlt} fallbackText={brandText} mobile />
      </Link>
      <div className="flex shrink-0 items-center gap-1">
        <Button type="button" size="icon" variant="ghost" aria-label={searchLabel} aria-expanded={searchOpen} onClick={() => { setSearchOpen((current) => !current); setMenuOpen(false); setLanguageOpen(false); }}><Search className="h-5 w-5" /></Button>
        {cartEnabled ? <CartHeaderButton label={cartLabel} /> : null}
        {showLanguageShortcut ? <div ref={languagePickerRef} className="relative">
          <Button type="button" size="sm" variant="ghost" className="min-w-9 px-2 text-xs font-semibold" aria-label={`${languageLabel}: ${mobileLocaleOptions.find((option) => option.locale === locale)?.label || locale}`} aria-expanded={languageOpen} onClick={() => { setLanguageOpen((current) => !current); setMenuOpen(false); setSearchOpen(false); }}>{localeShortLabel[locale]}</Button>
          {languageOpen ? <div className="absolute end-0 top-full z-[80] mt-2 w-60 max-w-[calc(100vw-2rem)] rounded-md border bg-background p-2 shadow-xl">
            <p className="px-2 pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{languageLabel}</p>
            <div className="space-y-1">{mobileLocaleOptions.map((option) => {
              const active = option.locale === locale;
              return <button key={`shortcut-${option.locale}`} type="button" aria-current={active ? "true" : undefined} onClick={() => changeLocale(option.locale)} className={`flex w-full items-center gap-2 rounded-md px-3 py-2 text-start text-sm ${active ? "bg-primary/10 font-semibold text-primary" : "hover:bg-muted"}`}><span className="min-w-0 flex-1">{option.label}</span>{active ? <Check className="h-4 w-4 shrink-0" /> : null}</button>;
            })}</div>
          </div> : null}
        </div> : null}
        <Button type="button" size="icon" variant="ghost" aria-label={menuLabel} aria-expanded={menuOpen} onClick={() => { setMenuOpen(true); setSearchOpen(false); setLanguageOpen(false); }}><Menu className="h-5 w-5" /></Button>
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

          <section className="space-y-2 border-t pt-5">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{languageLabel}</h2>
            <div className="grid grid-cols-2 gap-2">
              {mobileLocaleOptions.map((option) => {
                const active = option.locale === locale;
                return <button key={option.locale} type="button" aria-current={active ? "true" : undefined} onClick={() => changeLocale(option.locale)} className={`flex min-w-0 items-center gap-2 rounded-md border px-3 py-2 text-start text-sm ${active ? "border-primary bg-primary/10 text-primary" : "hover:bg-muted"}`}><span className="min-w-0 flex-1 truncate">{option.label}</span>{active ? <Check className="h-4 w-4 shrink-0" /> : null}</button>;
              })}
            </div>
          </section>

          <section className="space-y-2 border-t pt-5">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{regionCurrencyLabel}</h2>
            <CountryCurrencySelector enabledCurrencies={enabledCurrencies} currentCurrency={currentCurrency} />
          </section>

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
