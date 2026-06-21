"use client";

import { Check, ChevronDown } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { localePathFor } from "@/i18n/locale-detection";
import { localeCookieName, routing, type Locale } from "@/i18n/routing";
import { currencyCookieName, currencyDefinitions, type CurrencyCode } from "@/lib/currency";

export type RegionPreferenceLabels = {
  title: string; description: string; commonRegions: string; customize: string; language: string; currency: string; apply: string; ariaLabel: string;
  regions: Record<string, string>;
};

const localeLabels: Record<Locale, string> = { zh: "中文", en: "English", es: "Español", fr: "Français", ru: "Русский", ar: "العربية" };

const regionPresets: Array<{ region: string; flag: string; locale: Locale; currency: CurrencyCode }> = [
  { region: "CN", flag: "🇨🇳", locale: "zh", currency: "CNY" }, { region: "US", flag: "🇺🇸", locale: "en", currency: "USD" },
  { region: "EU", flag: "🇪🇺", locale: "en", currency: "EUR" }, { region: "GB", flag: "🇬🇧", locale: "en", currency: "GBP" },
  { region: "HK", flag: "🇭🇰", locale: "zh", currency: "HKD" }, { region: "SG", flag: "🇸🇬", locale: "en", currency: "SGD" },
  { region: "JP", flag: "🇯🇵", locale: "en", currency: "JPY" }, { region: "AU", flag: "🇦🇺", locale: "en", currency: "AUD" },
  { region: "CA", flag: "🇨🇦", locale: "en", currency: "CAD" }, { region: "AE", flag: "🇦🇪", locale: "en", currency: "AED" },
  { region: "SA", flag: "🇸🇦", locale: "ar", currency: "SAR" }, { region: "RU", flag: "🇷🇺", locale: "ru", currency: "RUB" }
];

export function RegionPreferenceSelector({ locale, currentCurrency, enabledCurrencies, labels, mode = "desktop" }: {
  locale: Locale; currentCurrency: CurrencyCode; enabledCurrencies: CurrencyCode[]; labels: RegionPreferenceLabels; mode?: "desktop" | "compact" | "panel";
}) {
  const [open, setOpen] = useState(false);
  const [draftLocale, setDraftLocale] = useState(locale);
  const [draftCurrency, setDraftCurrency] = useState(currentCurrency);
  const rootRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const availablePresets = regionPresets.filter((preset) => enabledCurrencies.includes(preset.currency));
  const matchedPreset = availablePresets.find((preset) => preset.locale === locale && preset.currency === currentCurrency);

  useEffect(() => { setDraftLocale(locale); setDraftCurrency(currentCurrency); }, [currentCurrency, locale]);
  useEffect(() => {
    if (mode === "panel" || !open) return;
    const closeOutside = (event: MouseEvent) => { if (!rootRef.current?.contains(event.target as Node)) setOpen(false); };
    const closeEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", closeOutside); document.addEventListener("keydown", closeEscape);
    return () => { document.removeEventListener("mousedown", closeOutside); document.removeEventListener("keydown", closeEscape); };
  }, [mode, open]);

  function apply(nextLocale: Locale, nextCurrency: CurrencyCode) {
    document.cookie = `${currencyCookieName}=${nextCurrency}; path=/; max-age=31536000; samesite=lax`;
    document.cookie = `${localeCookieName}=${nextLocale}; path=/; max-age=31536000; samesite=lax`;
    const nextPath = localePathFor(pathname, nextLocale);
    const query = searchParams.toString();
    setOpen(false);
    router.push(query ? `${nextPath}?${query}` : nextPath);
    router.refresh();
  }

  const content = <div className="space-y-4">
    <div><h2 className="font-semibold">{labels.title}</h2><p className="mt-1 text-xs leading-5 text-muted-foreground">{labels.description}</p></div>
    <section><h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{labels.commonRegions}</h3><div className="mt-2 grid grid-cols-2 gap-2">{availablePresets.map((preset) => {
      const active = preset.locale === locale && preset.currency === currentCurrency;
      return <button key={preset.region} type="button" aria-current={active ? "true" : undefined} onClick={() => apply(preset.locale, preset.currency)} className={`flex min-w-0 items-center gap-2 rounded-md border px-3 py-2 text-start text-sm ${active ? "border-primary bg-primary/10 text-primary" : "hover:bg-muted"}`}><span className="text-lg">{preset.flag}</span><span className="min-w-0 flex-1"><span className="block truncate">{labels.regions[preset.region]}</span><span className="block text-xs text-muted-foreground">{localeLabels[preset.locale]} / {preset.currency}</span></span>{active ? <Check className="h-4 w-4 shrink-0" /> : null}</button>;
    })}</div></section>
    <section className="border-t pt-4"><h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{labels.customize}</h3><div className="mt-2 grid gap-3 sm:grid-cols-2"><label className="space-y-1 text-sm"><span>{labels.language}</span><select value={draftLocale} onChange={(event) => setDraftLocale(event.target.value as Locale)} className="h-10 w-full rounded-md border bg-background px-3">{routing.locales.map((option) => <option key={option} value={option}>{localeLabels[option]}</option>)}</select></label><label className="space-y-1 text-sm"><span>{labels.currency}</span><select value={draftCurrency} onChange={(event) => setDraftCurrency(event.target.value as CurrencyCode)} className="h-10 w-full rounded-md border bg-background px-3">{enabledCurrencies.map((code) => <option key={code} value={code}>{code} · {currencyDefinitions[code].name}</option>)}</select></label></div><Button type="button" className="mt-3 w-full" onClick={() => apply(draftLocale, draftCurrency)}>{labels.apply}</Button></section>
  </div>;

  if (mode === "panel") return <div className="rounded-md border bg-muted/20 p-3">{content}</div>;
  const flag = matchedPreset?.flag ?? "🌐";
  return <div ref={rootRef} className="relative"><Button type="button" variant="outline" size={mode === "compact" ? "icon" : "sm"} className={mode === "compact" ? "text-lg" : "max-w-[190px] gap-2 px-3"} aria-label={labels.ariaLabel} aria-expanded={open} onClick={() => setOpen((value) => !value)}>{flag}{mode === "desktop" ? <><span className="max-w-24 truncate">{localeLabels[locale]}</span><span className="text-muted-foreground">/ {currentCurrency}</span><ChevronDown className="h-3.5 w-3.5" /></> : null}</Button>{open ? <div className="absolute end-0 top-full z-[85] mt-2 w-[min(420px,calc(100vw-1.5rem))] rounded-lg border bg-background p-4 shadow-xl">{content}</div> : null}</div>;
}
