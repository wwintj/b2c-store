"use client";

import { Check, ChevronDown } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { localePathFor } from "@/i18n/locale-detection";
import { localeCookieName, type Locale } from "@/i18n/routing";
import { buildBlogPublicPath } from "@/lib/blog-public-path";
import { currencyCookieName, type CurrencyCode } from "@/lib/currency";
import { builtInLocales, getLocaleConfig } from "@/lib/site-languages";

export type RegionPreferenceLabels = {
  title: string;
  ariaLabel: string;
};

const languageOptions = builtInLocales.map((item) => ({
  flag: item.flag,
  locale: item.code,
  currency: item.defaultCurrency as CurrencyCode
}));

export function RegionPreferenceSelector({ locale, defaultCurrency, enabledCurrencies, enabledLocales, labels, mode = "desktop", alternateLocalePaths }: {
  locale: Locale; currentCurrency: CurrencyCode; defaultCurrency: CurrencyCode; enabledCurrencies: CurrencyCode[]; enabledLocales?: Locale[]; labels: RegionPreferenceLabels; mode?: "desktop" | "compact" | "panel"; alternateLocalePaths?: Partial<Record<Locale, string>>;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const visibleLanguageOptions = languageOptions.filter((option) => !enabledLocales || enabledLocales.includes(option.locale));
  const currentLanguage = visibleLanguageOptions.find((option) => option.locale === locale) ?? visibleLanguageOptions[0] ?? languageOptions[0];
  const currentLanguageLabel = getLocaleConfig(currentLanguage.locale).nativeLabel;

  useEffect(() => {
    if (mode === "panel" || !open) return;
    const closeOutside = (event: MouseEvent) => { if (!rootRef.current?.contains(event.target as Node)) setOpen(false); };
    const closeEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", closeOutside); document.addEventListener("keydown", closeEscape);
    return () => { document.removeEventListener("mousedown", closeOutside); document.removeEventListener("keydown", closeEscape); };
  }, [mode, open]);

  function availableCurrency(preferredCurrency: CurrencyCode) {
    if (enabledCurrencies.includes(preferredCurrency)) return preferredCurrency;
    if (enabledCurrencies.includes(defaultCurrency)) return defaultCurrency;
    if (enabledCurrencies.includes("USD")) return "USD";
    return enabledCurrencies[0] ?? "USD";
  }

  function apply(nextLocale: Locale, nextCurrency: CurrencyCode) {
    document.cookie = `${currencyCookieName}=${nextCurrency}; path=/; max-age=31536000; samesite=lax`;
    document.cookie = `${localeCookieName}=${nextLocale}; path=/; max-age=31536000; samesite=lax`;
    const nextPath = alternateLocalePaths
      ? alternateLocalePaths[nextLocale] || buildBlogPublicPath(nextLocale)
      : localePathFor(pathname, nextLocale);
    const query = searchParams.toString();
    setOpen(false);
    router.push(query ? `${nextPath}?${query}` : nextPath);
    router.refresh();
  }

  const content = <div>
    <h2 className="px-1 pb-2 text-sm font-semibold">{labels.title}</h2>
    <div className="space-y-1">{visibleLanguageOptions.map((option) => {
      const active = option.locale === locale;
      const currency = availableCurrency(option.currency);
      return <button key={option.locale} type="button" aria-current={active ? "true" : undefined} onClick={() => apply(option.locale, currency)} className={`flex w-full min-w-0 items-center gap-3 rounded-md px-3 py-2.5 text-start text-sm ${active ? "bg-primary/10 font-semibold text-primary" : "hover:bg-muted"}`}><span className="text-lg" aria-hidden="true">{option.flag}</span><span className="min-w-0 flex-1 truncate">{getLocaleConfig(option.locale).nativeLabel}</span>{active ? <Check className="h-4 w-4 shrink-0" /> : null}</button>;
    })}</div>
  </div>;

  if (visibleLanguageOptions.length <= 1) return null;
  if (mode === "panel") return <div className="rounded-md border bg-muted/20 p-3">{content}</div>;
  return <div ref={rootRef} className="relative"><Button type="button" variant="outline" size={mode === "compact" ? "icon" : "sm"} className={mode === "compact" ? "text-lg" : "max-w-[150px] gap-2 px-3"} aria-label={labels.ariaLabel} aria-expanded={open} onClick={() => setOpen((value) => !value)}>{currentLanguage.flag}{mode === "desktop" ? <><span className="max-w-24 truncate">{currentLanguageLabel}</span><ChevronDown className="h-3.5 w-3.5 shrink-0" /></> : null}</Button>{open ? <div className="absolute end-0 top-full z-[85] mt-2 w-[min(280px,calc(100vw-1.5rem))] rounded-lg border bg-background p-3 shadow-xl">{content}</div> : null}</div>;
}
