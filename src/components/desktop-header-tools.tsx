"use client";

import { Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { HeaderSearchForm } from "@/components/header-search-form";
import { RegionPreferenceSelector, type RegionPreferenceLabels } from "@/components/region-preference-selector";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/routing";
import type { CurrencyCode } from "@/lib/currency";

export function DesktopHeaderTools({
  locale,
  searchLabel,
  searchPlaceholder,
  regionLabels,
  closeLabel,
  enabledCurrencies,
  enabledLocales,
  defaultCurrency,
  currentCurrency,
  alternateLocalePaths
}: {
  locale: Locale;
  searchLabel: string;
  searchPlaceholder: string;
  regionLabels: RegionPreferenceLabels;
  closeLabel: string;
  enabledCurrencies: CurrencyCode[];
  enabledLocales: Locale[];
  defaultCurrency: CurrencyCode;
  currentCurrency: CurrencyCode;
  alternateLocalePaths?: Partial<Record<Locale, string>>;
}) {
  const [searchOpen, setSearchOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const searchButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const closeOutside = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        if (searchOpen) {
          setSearchOpen(false);
          searchButtonRef.current?.focus();
        }
      }
    };
    const closeEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && searchOpen) {
        setSearchOpen(false);
        searchButtonRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", closeOutside);
    document.addEventListener("keydown", closeEscape);
    return () => {
      document.removeEventListener("mousedown", closeOutside);
      document.removeEventListener("keydown", closeEscape);
    };
  }, [searchOpen]);

  function closeSearch() {
    setSearchOpen(false);
    requestAnimationFrame(() => searchButtonRef.current?.focus());
  }

  return <div ref={rootRef} className="relative flex shrink-0 items-center gap-2">
    <Button ref={searchButtonRef} type="button" size="icon" variant="ghost" aria-label={searchLabel} aria-expanded={searchOpen} onClick={() => setSearchOpen((value) => !value)}><Search className="h-4 w-4" /></Button>
    <RegionPreferenceSelector locale={locale} enabledCurrencies={enabledCurrencies} enabledLocales={enabledLocales} defaultCurrency={defaultCurrency} currentCurrency={currentCurrency} labels={regionLabels} alternateLocalePaths={alternateLocalePaths} />
    {searchOpen ? <div role="search" className="absolute end-0 top-full z-[75] mt-3 flex w-[min(440px,calc(100vw-2rem))] items-center gap-2 rounded-lg border bg-background p-3 shadow-xl"><HeaderSearchForm placeholder={searchPlaceholder} locale={locale} className="flex-1" onNavigate={closeSearch} autoFocus /><Button type="button" size="icon" variant="ghost" aria-label={closeLabel} onClick={closeSearch}><X className="h-4 w-4" /></Button></div> : null}
  </div>;
}
