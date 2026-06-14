/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { localePathFor } from "@/i18n/locale-detection";
import { isLocale, localeCookieName, routing, type Locale } from "@/i18n/routing";

const options = [
  {
    key: "us",
    locale: "en",
    flag: "/flags/us.svg",
    country: "English",
    currency: "USD"
  },
  {
    key: "cn",
    locale: "zh",
    flag: "/flags/cn.svg",
    country: "中文",
    currency: "CNY"
  },
  {
    key: "es",
    locale: "es",
    flag: "/flags/es.svg",
    country: "España",
    currency: "EUR"
  },
  {
    key: "fr",
    locale: "fr",
    flag: "/flags/fr.svg",
    country: "Français",
    currency: "EUR"
  },
  {
    key: "ru",
    locale: "ru",
    flag: "/flags/ru.svg",
    country: "Россия",
    currency: "RUB"
  },
  {
    key: "sa",
    locale: "ar",
    flag: "/flags/sa.svg",
    country: "السعودية",
    currency: "SAR"
  }
] satisfies Array<{
  key: string;
  locale: Locale;
  flag: string;
  country: string;
  currency: string;
}>;

function readLocaleCookie() {
  if (typeof document === "undefined") {
    return null;
  }

  const cookie = document.cookie
    .split(";")
    .map((item) => item.trim())
    .find((item) => item.startsWith(`${localeCookieName}=`));
  const value = cookie ? decodeURIComponent(cookie.split("=")[1] ?? "") : undefined;
  return isLocale(value) ? value : null;
}

function localeFromPathname(pathname: string) {
  const [, firstSegment] = pathname.split("/");
  return isLocale(firstSegment) ? firstSegment : routing.defaultLocale;
}

export function CountryCurrencySelector({
  locale = routing.defaultLocale
}: {
  locale?: Locale;
}) {
  const [selected, setSelected] = useState(
    options.find((option) => option.locale === locale) ?? options[0]
  );
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const activeLocale = isLocale(locale)
      ? locale
      : readLocaleCookie() ?? localeFromPathname(pathname);
    setSelected(options.find((option) => option.locale === activeLocale) ?? options[0]);
  }, [locale, pathname]);

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  function selectOption(option: (typeof options)[number]) {
    setSelected(option);
    setOpen(false);
    document.cookie = `${localeCookieName}=${option.locale}; path=/; max-age=31536000; samesite=lax`;

    const nextPathname = localePathFor(pathname, option.locale);
    const query = searchParams.toString();
    router.push(query ? `${nextPathname}?${query}` : nextPathname);
    router.refresh();
  }

  return (
    <div ref={containerRef} className="relative w-[120px] min-w-[120px]">
      <button
        type="button"
        className="flex h-9 w-full items-center justify-between gap-2 rounded-md border bg-background px-2 text-sm"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <span className="flex min-w-0 items-center gap-2">
          <img
            src={selected.flag}
            alt=""
            className="block h-4 min-h-4 w-6 min-w-6 flex-none rounded-sm object-cover"
          />
          <span className="whitespace-nowrap">{selected.currency}</span>
        </span>
      </button>
      {open ? (
        <div className="absolute right-0 z-[80] mt-2 w-60 max-w-[calc(100vw-2rem)] rounded-md border bg-background p-1 shadow-lg">
          {options.map((option) => (
            <button
              key={option.key}
              type="button"
              className="flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left text-sm hover:bg-muted"
              onClick={() => selectOption(option)}
            >
              <img
                src={option.flag}
                alt=""
                className="block h-4 min-h-4 w-6 min-w-6 flex-none rounded-sm object-cover"
              />
              <span className="min-w-0 flex-1 truncate">{option.country}</span>
              <span className="text-muted-foreground">{option.currency}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
