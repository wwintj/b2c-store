"use client";

import Link from "next/link";
import { Check, Globe2, Menu, Search, User, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AccountMenu, type AccountMenuItem } from "@/components/account-menu";
import { HeaderSearchForm } from "@/components/header-search-form";
import { CartHeaderButton } from "@/components/site-cart";
import { SiteContainer } from "@/components/site-container";
import { Button } from "@/components/ui/button";
import { localePathFor } from "@/i18n/locale-detection";
import { localeCookieName, type Locale } from "@/i18n/routing";

type MobileNavigationItem = { href: string; label: string };

const mobileLocaleOptions: Array<{
  locale: Locale;
  label: string;
  currency: string;
}> = [
  { locale: "zh", label: "中文", currency: "CNY" },
  { locale: "en", label: "English", currency: "USD" },
  { locale: "es", label: "Español", currency: "EUR" },
  { locale: "fr", label: "Français", currency: "EUR" },
  { locale: "ru", label: "Русский", currency: "RUB" },
  { locale: "ar", label: "العربية", currency: "SAR" }
];

export function MobileStorefrontHeader({
  locale,
  siteName,
  homeHref,
  navigationItems,
  searchPlaceholder,
  searchLabel,
  menuLabel,
  closeLabel,
  languageLabel,
  cartEnabled,
  cartLabel,
  cartHref,
  accountItems,
  accountLabel,
  logoutLabel,
  displayName,
  loginHref,
  loginLabel
}: {
  locale: Locale;
  siteName: string;
  homeHref: string;
  navigationItems: MobileNavigationItem[];
  searchPlaceholder: string;
  searchLabel: string;
  menuLabel: string;
  closeLabel: string;
  languageLabel: string;
  cartEnabled: boolean;
  cartLabel: string;
  cartHref: string;
  accountItems: AccountMenuItem[];
  accountLabel: string;
  logoutLabel: string;
  displayName: string;
  loginHref?: string;
  loginLabel: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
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

  const links = [{ href: homeHref, label: navigationItems.find((item) => item.href === homeHref)?.label || "Home" }, ...navigationItems.filter((item) => item.href !== homeHref)];
  const isActive = (href: string) => href === homeHref ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  function changeLocale(nextLocale: Locale) {
    document.cookie = `${localeCookieName}=${nextLocale}; path=/; max-age=31536000; samesite=lax`;
    const nextPathname = localePathFor(pathname, nextLocale);
    const query = searchParams.toString();
    setMenuOpen(false);
    router.push(query ? `${nextPathname}?${query}` : nextPathname);
    router.refresh();
  }

  return <div className="relative lg:hidden">
    <SiteContainer className="flex h-16 items-center justify-between gap-2">
      <Link href={homeHref} className="min-w-0 flex-1 truncate text-base font-semibold">{siteName}</Link>
      <div className="flex shrink-0 items-center gap-1">
        <Button type="button" size="icon" variant="ghost" aria-label={searchLabel} aria-expanded={searchOpen} onClick={() => { setSearchOpen((current) => !current); setMenuOpen(false); }}><Search className="h-5 w-5" /></Button>
        {cartEnabled ? <CartHeaderButton label={cartLabel} /> : null}
        {accountItems.length ? <AccountMenu ariaLabel={accountLabel} items={accountItems} logoutLabel={logoutLabel} displayName={displayName} /> : loginHref ? <Button asChild size="icon" variant="ghost"><Link href={loginHref} aria-label={loginLabel}><User className="h-5 w-5" /></Link></Button> : null}
        <Button type="button" size="icon" variant="ghost" className="hidden sm:inline-flex" aria-label={languageLabel} onClick={() => { setMenuOpen(true); setSearchOpen(false); }}><Globe2 className="h-5 w-5" /></Button>
        <Button type="button" size="icon" variant="ghost" aria-label={menuLabel} aria-expanded={menuOpen} onClick={() => { setMenuOpen(true); setSearchOpen(false); }}><Menu className="h-5 w-5" /></Button>
      </div>
    </SiteContainer>

    {searchOpen ? <div className="absolute inset-x-0 top-full border-b bg-background p-3 shadow-lg"><SiteContainer><HeaderSearchForm placeholder={searchPlaceholder} locale={locale} onNavigate={() => setSearchOpen(false)} /></SiteContainer></div> : null}

    {menuOpen ? <div className="fixed inset-0 z-[90] bg-black/45" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setMenuOpen(false); }}>
      <aside role="dialog" aria-modal="true" aria-label={menuLabel} className="absolute inset-y-0 end-0 flex w-[min(88vw,360px)] flex-col overflow-y-auto bg-background shadow-2xl">
        <header className="flex items-center justify-between gap-3 border-b p-4"><span className="min-w-0 truncate font-semibold">{siteName}</span><Button type="button" size="icon" variant="ghost" aria-label={closeLabel} onClick={() => setMenuOpen(false)}><X className="h-5 w-5" /></Button></header>
        <nav className="space-y-1 p-3">{links.map((item) => <Link key={item.href} href={item.href} onClick={() => setMenuOpen(false)} className={`block break-words rounded-md px-3 py-3 text-sm ${isActive(item.href) ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted"}`}>{item.label}</Link>)}</nav>
        <div className="space-y-4 border-t p-4">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{languageLabel}</p>
            <div className="grid grid-cols-2 gap-2">
              {mobileLocaleOptions.map((option) => {
                const active = option.locale === locale;
                return <button key={option.locale} type="button" aria-current={active ? "true" : undefined} onClick={() => changeLocale(option.locale)} className={`flex min-w-0 items-center gap-2 rounded-md border px-3 py-2 text-start text-sm ${active ? "border-primary bg-primary/10 text-primary" : "hover:bg-muted"}`}><span className="min-w-0 flex-1 truncate">{option.label}</span><span className="shrink-0 text-[10px] text-muted-foreground">{option.currency}</span>{active ? <Check className="h-4 w-4 shrink-0" /> : null}</button>;
              })}
            </div>
          </div>
        </div>
        <div className="mt-auto space-y-4 border-t p-4">
          {accountItems.length ? <div className="space-y-1">{accountItems.map((item) => <Link key={item.href} href={item.href} onClick={() => setMenuOpen(false)} className={`flex items-center justify-between rounded-md px-3 py-2 text-sm hover:bg-muted ${item.highlight ? "font-semibold text-primary" : ""}`}><span>{item.label}</span>{item.badge ? <span className="rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">{item.badge}</span> : null}</Link>)}</div> : loginHref ? <Button asChild className="w-full"><Link href={loginHref} onClick={() => setMenuOpen(false)}>{loginLabel}</Link></Button> : null}
          {cartEnabled ? <Button asChild variant="outline" className="w-full"><Link href={cartHref} onClick={() => setMenuOpen(false)}>{cartLabel}</Link></Button> : null}
        </div>
      </aside>
    </div> : null}
  </div>;
}
