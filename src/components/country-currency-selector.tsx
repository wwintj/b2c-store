"use client";

import Image from "next/image";
import { useState } from "react";

const options = [
  {
    key: "us",
    flag: "/flags/us.svg",
    country: "美国",
    currency: "USD$"
  },
  {
    key: "cn",
    flag: "/flags/cn.svg",
    country: "中国",
    currency: "CNY¥"
  },
  {
    key: "es",
    flag: "/flags/es.svg",
    country: "西班牙",
    currency: "EUR€"
  },
  {
    key: "fr",
    flag: "/flags/fr.svg",
    country: "法国",
    currency: "EUR€"
  },
  {
    key: "ru",
    flag: "/flags/ru.svg",
    country: "俄罗斯",
    currency: "RUB₽"
  },
  {
    key: "sa",
    flag: "/flags/sa.svg",
    country: "沙特",
    currency: "SAR ر.س"
  }
];

export function CountryCurrencySelector() {
  const [selected, setSelected] = useState(options[0]);

  return (
    <details className="relative">
      <summary className="flex h-9 cursor-pointer list-none items-center gap-2 rounded-md border px-2 text-sm marker:hidden">
        <Image
          src={selected.flag}
          alt=""
          width={24}
          height={16}
          className="h-4 w-6 rounded-sm object-cover"
        />
        <span className="whitespace-nowrap">{selected.currency}</span>
      </summary>
      <div className="absolute right-0 z-20 mt-2 w-56 rounded-md border bg-background p-1 shadow-lg">
        {options.map((option) => (
          <button
            key={option.key}
            type="button"
            className="flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left text-sm hover:bg-muted"
            onClick={() => setSelected(option)}
          >
            <Image
              src={option.flag}
              alt=""
              width={24}
              height={16}
              className="h-4 w-6 rounded-sm object-cover"
            />
            <span className="flex-1">{option.country}</span>
            <span className="text-muted-foreground">{option.currency}</span>
          </button>
        ))}
      </div>
    </details>
  );
}
