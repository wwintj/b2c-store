/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useRef, useState } from "react";

const options = [
  {
    key: "us",
    flag: "/flags/us.svg",
    country: "United States",
    currency: "USD"
  },
  {
    key: "cn",
    flag: "/flags/cn.svg",
    country: "中国",
    currency: "CNY"
  },
  {
    key: "es",
    flag: "/flags/es.svg",
    country: "España",
    currency: "EUR"
  },
  {
    key: "fr",
    flag: "/flags/fr.svg",
    country: "France",
    currency: "EUR"
  },
  {
    key: "ru",
    flag: "/flags/ru.svg",
    country: "Россия",
    currency: "RUB"
  },
  {
    key: "sa",
    flag: "/flags/sa.svg",
    country: "السعودية",
    currency: "SAR"
  }
];

export function CountryCurrencySelector() {
  const [selected, setSelected] = useState(options[0]);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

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
              onClick={() => {
                setSelected(option);
                setOpen(false);
              }}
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
