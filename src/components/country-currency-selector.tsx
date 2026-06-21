"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { currencyCookieName, currencyDefinitions, type CurrencyCode } from "@/lib/currency";

export function CountryCurrencySelector({
  enabledCurrencies,
  currentCurrency
}: {
  enabledCurrencies: CurrencyCode[];
  currentCurrency: CurrencyCode;
}) {
  const [selected, setSelected] = useState(currentCurrency);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => setSelected(currentCurrency), [currentCurrency]);
  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  function selectCurrency(currency: CurrencyCode) {
    setSelected(currency);
    setOpen(false);
    document.cookie = `${currencyCookieName}=${currency}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }

  return <div ref={containerRef} className="relative w-[120px] min-w-[120px]">
    <button type="button" className="flex h-9 w-full items-center justify-between gap-2 rounded-md border bg-background px-3 text-sm" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
      <span>{currencyDefinitions[selected].symbol}</span><span className="font-medium">{selected}</span>
    </button>
    {open ? <div className="absolute end-0 z-[80] mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-md border bg-background p-1 shadow-lg">
      {enabledCurrencies.map((code) => <button key={code} type="button" onClick={() => selectCurrency(code)} className={`flex w-full items-center gap-2 rounded-sm px-3 py-2 text-start text-sm ${selected === code ? "bg-primary/10 text-primary" : "hover:bg-muted"}`}><span className="w-8">{currencyDefinitions[code].symbol}</span><span className="min-w-0 flex-1 truncate">{currencyDefinitions[code].name}</span><span>{code}</span>{selected === code ? <Check className="h-4 w-4" /> : null}</button>)}
    </div> : null}
  </div>;
}
