"use client";

import { Check, Languages, Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CountryCurrencySelector } from "@/components/country-currency-selector";
import { HeaderSearchForm } from "@/components/header-search-form";
import { Button } from "@/components/ui/button";
import { localePathFor } from "@/i18n/locale-detection";
import { localeCookieName, routing, type Locale } from "@/i18n/routing";
import type { CurrencyCode } from "@/lib/currency";

const localeLabels: Record<Locale, string> = {
  zh: "中文", en: "English", es: "Español", fr: "Français", ru: "Русский", ar: "العربية"
};

export function DesktopHeaderTools({
  locale,
  searchLabel,
  searchPlaceholder,
  languageLabel,
  closeLabel,
  enabledCurrencies,
  currentCurrency
}: {
  locale: Locale;
  searchLabel: string;
  searchPlaceholder: string;
  languageLabel: string;
  closeLabel: string;
  enabledCurrencies: CurrencyCode[];
  currentCurrency: CurrencyCode;
}) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [languageOpen, setLanguageOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const searchButtonRef = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();

  useEffect(() => {
    const closeOutside = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setLanguageOpen(false);
        if (searchOpen) {
          setSearchOpen(false);
          searchButtonRef.current?.focus();
        }
      }
    };
    const closeEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && (searchOpen || languageOpen)) {
        setSearchOpen(false);
        setLanguageOpen(false);
        searchButtonRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", closeOutside);
    document.addEventListener("keydown", closeEscape);
    return () => {
      document.removeEventListener("mousedown", closeOutside);
      document.removeEventListener("keydown", closeEscape);
    };
  }, [languageOpen, searchOpen]);

  function changeLocale(nextLocale: Locale) {
    document.cookie = `${localeCookieName}=${nextLocale}; path=/; max-age=31536000; samesite=lax`;
    const nextPath = localePathFor(pathname, nextLocale);
    const query = searchParams.toString();
    setLanguageOpen(false);
    router.push(query ? `${nextPath}?${query}` : nextPath);
    router.refresh();
  }

  function closeSearch() {
    setSearchOpen(false);
    requestAnimationFrame(() => searchButtonRef.current?.focus());
  }

  return <div ref={rootRef} className="relative flex shrink-0 items-center gap-2">
    <Button ref={searchButtonRef} type="button" size="icon" variant="ghost" aria-label={searchLabel} aria-expanded={searchOpen} onClick={() => { setSearchOpen((value) => !value); setLanguageOpen(false); }}><Search className="h-4 w-4" /></Button>
    <div className="relative">
      <Button type="button" size="sm" variant="outline" className="gap-2 px-3" aria-label={languageLabel} aria-expanded={languageOpen} onClick={() => { setLanguageOpen((value) => !value); setSearchOpen(false); }}><Languages className="h-4 w-4" /><span className="max-w-20 truncate">{localeLabels[locale]}</span></Button>
      {languageOpen ? <div className="absolute end-0 top-full z-[80] mt-2 w-56 rounded-md border bg-background p-1 shadow-lg">{routing.locales.map((option) => <button key={option} type="button" onClick={() => changeLocale(option)} className={`flex w-full items-center gap-2 rounded-sm px-3 py-2 text-start text-sm ${option === locale ? "bg-primary/10 font-semibold text-primary" : "hover:bg-muted"}`}><span className="min-w-0 flex-1">{localeLabels[option]}</span>{option === locale ? <Check className="h-4 w-4" /> : null}</button>)}</div> : null}
    </div>
    <CountryCurrencySelector enabledCurrencies={enabledCurrencies} currentCurrency={currentCurrency} />
    {searchOpen ? <div role="search" className="absolute end-0 top-full z-[75] mt-3 flex w-[min(440px,calc(100vw-2rem))] items-center gap-2 rounded-lg border bg-background p-3 shadow-xl"><HeaderSearchForm placeholder={searchPlaceholder} locale={locale} className="flex-1" onNavigate={closeSearch} autoFocus /><Button type="button" size="icon" variant="ghost" aria-label={closeLabel} onClick={closeSearch}><X className="h-4 w-4" /></Button></div> : null}
  </div>;
}
